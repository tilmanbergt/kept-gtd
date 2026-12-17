/**
 * A stand-in for `sn-plugin-lib` on top of FakeFs
 * (docs/dev/history/technical-design-quality-hardening.md §4.2).
 *
 * A note is a `.note` file whose content is JSON - pages with keywords,
 * titles and the elements the plugin wrote (textboxes, links, title
 * elements) - so moving or renaming it through the file system keeps it. The
 * device state the plugin asks about (the open note and page, the sidebar
 * buttons) lives here. The pen (`penUp`, pen-up and life events, stroke points
 * and recognition) is in fakePen.ts; element changes (`modifyElements`,
 * page-level calls on the open note, saves) are recorded in `modifications`
 * and `saves`. Lasso and PNG rendering are device only: every call this fake
 * doesn't know answers "not available" and is recorded in `unsupported`, so a
 * scenario that needs one fails visibly.
 */
import {FakeFs} from './fakeFs';
import {boundsOf, EMR_MAX_X, EMR_MAX_Y, fakeAccessor, FakePen, PenStroke, StrokeData} from './fakePen';

/** An element as the plugin builds it (supernote/fileSystem.ts's `Element`), plus a title element's `title`. */
export interface FakeElement {
  uuid: string;
  type: number;
  pageNum: number;
  layerNum: number;
  numInPage: number;
  userData?: string | null;
  textBox: {textContentFull: string | null} | null;
  link: {fullText: string} | null;
  title?: {controlTrailNums: number[]} | null;
  /** A stroke's pen; a geometry's shape; the stroke's rect as the SDK reports it. */
  thickness?: number;
  stroke?: {penColor?: number; penType?: number} | null;
  geometry?: {points?: Array<{x: number; y: number}>; penColor?: number; type?: string} | null;
  recognizeResult?: {up_left_point_x: number; up_left_point_y: number; down_right_point_x: number; down_right_point_y: number} | null;
}

interface FakePage {
  keywords: string[];
  /** The template the page was made with; absent = the note's template (its first page). */
  template?: string;
  /** Headings the host already had on the page (set up by a scenario); title elements the plugin inserts live in `elements`. */
  titles: unknown[];
  elements: FakeElement[];
}

interface FakeNote {
  template: string;
  pages: FakePage[];
  /** Page size in pixels; absent = an A5 X portrait note (1404 × 1872). */
  size?: {width: number; height: number};
  /** The host's machine type (3 = A5 X, 4 = Nomad, 5 = Manta); absent = A5 X. */
  machineType?: number;
}

/** An A5 X portrait page; a horizontal note swaps the two. */
export const A5X_PAGE_SIZE = {width: 1404, height: 1872};

type Response<T> = {success: boolean; result?: T; error?: {code: number; message: string}};

/** A page with every field set (notes written before elements were modelled have none). */
const blankPage = (p: Partial<FakePage>): FakePage => ({
  keywords: p.keywords ?? [],
  titles: p.titles ?? [],
  elements: p.elements ?? [],
  ...(p.template ? {template: p.template} : {}),
});

/** Element positions on a page start at 1 (`numInPage`). */
const renumber = (elements: FakeElement[]): FakeElement[] => elements.map((el, i) => ({...el, numInPage: i + 1}));

/** Simple text metrics for `NativeModules.TextboxMetrics`: one line per text line, half the font size per character. */
export const fakeTextboxMetrics = {
  measureTextLayout: async ({text, width, fontSize}: {text: string; width: number; fontSize: number}) => {
    const lines = text.split('\n');
    const longest = Math.max(...lines.map(l => l.length));
    return {layoutHeight: Math.ceil(lines.length * fontSize * 1.2), lineCount: lines.length, maxLineWidth: Math.min(width, longest * fontSize * 0.5)};
  },
};

const ok = <T,>(result: T): Response<T> => ({success: true, result});
const fail = (message: string): Response<never> => ({success: false, error: {code: 1, message}});

export class FakeSdk {
  /** The file the plugin was opened from, or null (the host gives no path: launch file unknown). */
  currentFile: string | null = null;
  currentPage = 0;
  /** Notes the plugin asked the host to open, in order. */
  readonly opened: Array<{path: string; page: number}> = [];
  /** SDK calls this fake doesn't model. */
  readonly unsupported: string[] = [];
  closed = 0;
  /** The pen: pen-ups, life events, stroke points, recognition. */
  readonly pen = new FakePen();
  /** Every element change the plugin made: note, page, number and the pen it set. */
  readonly modifications: Array<{path: string; page: number; num: number; penColor: number | null; thickness: number | null}> = [];
  /** How often the plugin saved the open note. */
  saves = 0;
  /** When set, the next page-level or file-level modify fails with this error. */
  failNextModify: string | null = null;
  /** NOTE announcing each stroke twice: 'same' with the same uuid, 'fresh' with a new one (as after a change). */
  repeatPenUps: 'same' | 'fresh' | null = null;
  private elementCount = 0;
  private buttonListener: ((event: {id: number}) => void) | null = null;

  constructor(private readonly fs: FakeFs) {}

  /** Writes a note the way the host would have made it. */
  putNote(
    path: string,
    pages: Array<Partial<FakePage>> = [{}],
    template = 'style_white',
    shape: {size?: {width: number; height: number}; machineType?: number} = {},
  ): void {
    const note: FakeNote = {template, pages: pages.map(blankPage), ...shape};
    this.fs.put(path, JSON.stringify(note));
  }

  note(path: string): FakeNote | null {
    const text = this.fs.get(path);
    if (!text) return null;
    const note = JSON.parse(text) as FakeNote;
    return {...note, pages: note.pages.map(blankPage)};
  }

  /**
   * The user writes `strokes` on `page` of the open note: each lands on the page as an element
   * with the next number and is announced to the pen-up listener, one call per stroke. Returns
   * the strokes' numbers.
   */
  penUp(page: number, strokes: PenStroke[]): number[] {
    const path = this.currentFile;
    if (!path || !this.note(path)) throw new Error('fakeSdk: penUp needs an open note (currentFile)');
    const numbers: number[] = [];
    for (const stroke of strokes) {
      this.elementCount += 1;
      const uuid = `fake-stroke-${this.elementCount}`;
      const type = stroke.type ?? 0;
      const rect = boundsOf(stroke.points);
      const recognizeResult =
        type === 700
          ? {up_left_point_x: 0, up_left_point_y: 0, down_right_point_x: 0, down_right_point_y: 0}
          : {up_left_point_x: rect.left, up_left_point_y: rect.top, down_right_point_x: rect.right, down_right_point_y: rect.bottom};
      const penColor = stroke.penColor ?? 0;
      const thickness = stroke.thickness ?? 400;
      let num = 0;
      this.withNote(
        path,
        n =>
          this.onPage(n, page, p => {
            num = p.elements.length + 1;
            p.elements.push({
              uuid,
              type,
              pageNum: page,
              layerNum: 0,
              numInPage: num,
              userData: null,
              textBox: null,
              link: null,
              thickness,
              stroke: {penColor, penType: 10},
              geometry: type === 700 ? {points: stroke.points, type: 'GEO_polygon'} : null,
              recognizeResult,
            });
          }),
        true,
      );
      numbers.push(num);
      this.pen.note(uuid, stroke);
      const announce = (id: string) =>
        this.pen.emitPenUp([
          {uuid: id, numInPage: num, pageNum: page, type, layerNum: 0, recognizeResult, maxX: EMR_MAX_X, maxY: EMR_MAX_Y, thickness, status: 0, stroke: {penColor, penType: 10}},
        ]);
      announce(uuid);
      if (this.repeatPenUps) {
        const again = this.repeatPenUps === 'same' ? uuid : `${uuid}-again`;
        if (again !== uuid) this.pen.note(again, stroke);
        announce(again);
      }
    }
    return numbers;
  }

  /** The elements of a page of a note, as stored. */
  pageElements(path: string, page: number): FakeElement[] {
    return this.note(path)?.pages[page]?.elements ?? [];
  }

  private modify(path: string | null, page: number, elements: FakeElement[]): Response<boolean> {
    if (!path) return fail('no file open');
    if (this.failNextModify) {
      const message = this.failNextModify;
      this.failNextModify = null;
      return {success: false, error: {code: 105, message}};
    }
    return this.withNote(
      path,
      n =>
        this.onPage(n, page, p => {
          for (const changed of elements) {
            const index = p.elements.findIndex(el => el.numInPage === changed.numInPage);
            if (index < 0) continue;
            const clean = JSON.parse(JSON.stringify(changed)) as FakeElement;
            p.elements[index] = {...p.elements[index], ...clean, numInPage: changed.numInPage};
            const after = p.elements[index];
            this.modifications.push({
              path,
              page,
              num: changed.numInPage,
              penColor: after.stroke?.penColor ?? after.geometry?.penColor ?? null,
              thickness: after.thickness ?? null,
            });
          }
        }),
      true,
    );
  }

  /** Presses one of the plugin's sidebar or toolbar buttons. */
  pressButton(id: number): void {
    if (!this.buttonListener) throw new Error('fakeSdk: no button listener registered (is the app mounted?)');
    this.buttonListener({id});
  }

  private withNote<T>(path: string, run: (note: FakeNote) => Response<T>, write = false): Response<T> {
    const note = this.note(path);
    if (!note) return fail(`no note at ${path}`);
    const result = run(note);
    if (write) this.fs.put(path, JSON.stringify(note));
    return result;
  }

  private onPage(note: FakeNote, page: number, change: (p: FakePage) => unknown): Response<boolean> {
    if (!note.pages[page]) return fail(`no page ${page}`);
    change(note.pages[page]);
    return ok(true);
  }

  private unknown(api: string, name: string): () => Promise<Response<never>> {
    return async () => {
      this.unsupported.push(`${api}.${name}`);
      return fail(`${api}.${name} is not available in the fake device`);
    };
  }

  private notePermissionCall(call: string): void {
    this.permissionCalls.push(call);
    this.onPermissionCall?.(call);
  }

  private api<T extends object>(name: string, known: T): T {
    return new Proxy(known, {
      get: (target, prop) => (prop in target ? target[prop as keyof T] : typeof prop === 'string' ? this.unknown(name, prop) : undefined),
    });
  }

  /** Permissions not granted yet (each is granted when a request dialog is answered with Allow). */
  readonly deniedPermissions = new Set<string>();
  readonly grantedPermissions = new Set<string>();
  /** The request dialog answers Deny. */
  refuseRequests = false;
  /** Every permission dialog shown, in order. */
  readonly permissionRequests: string[] = [];
  /** Every permission call, in order: `has <permission>` and `request <permission>`. */
  readonly permissionCalls: string[] = [];
  /** Called on every permission call (e.g. to see what the screen showed at that moment). */
  onPermissionCall: ((call: string) => void) | null = null;

  /** e-ink refreshes the plugin asked for (NativePluginManager.invalidatePluginView). */
  refreshes = 0;

  /** The module object `jest.mock('sn-plugin-lib', …)` returns. */
  readonly module = {
    NativePluginManager: {
      invalidatePluginView: () => {
        this.refreshes += 1;
      },
    },
    PluginManager: this.api('PluginManager', {
      registerEventListener: (event: string, order: number, listener: {onMsg: (msg: unknown) => void}) =>
        this.pen.registerEventListener(event, order, listener),
      registerPluginLifeListener: (listener: {onMsg: (msg: unknown) => void}) => this.pen.registerPluginLifeListener(listener),
      registerButtonListener: (listener: {onButtonPress: (event: {id: number}) => void}) => {
        this.buttonListener = listener.onButtonPress;
        return {remove: () => (this.buttonListener = null)};
      },
      closePluginView: () => {
        this.closed += 1;
      },
      invalidatePluginView: () => undefined,
      hasPermission: async (permission: string) => {
        this.notePermissionCall(`has ${permission}`);
        return this.grantedPermissions.has(permission) || !this.deniedPermissions.has(permission);
      },
      requestPermission: async (permission: string) => {
        this.notePermissionCall(`request ${permission}`);
        this.permissionRequests.push(permission);
        if (this.refuseRequests) return false;
        this.grantedPermissions.add(permission);
        return true;
      },
    }),
    PluginCommAPI: this.api('PluginCommAPI', {
      getCurrentFilePath: async () => (this.currentFile ? ok(this.currentFile) : fail('no file open')),
      getCurrentPageNum: async () => ok(this.currentPage),
      getNoteSystemTemplates: async () => [{name: 'style_white', vUri: '', hUri: ''}],
      createElement: async (type: number) => {
        this.elementCount += 1;
        const uuid = `fake-element-${this.elementCount}`;
        const element: FakeElement = {uuid, type, pageNum: 0, layerNum: 0, numInPage: 0, userData: null, textBox: null, link: null};
        if (type === 0) {
          // A stroke built for recognition: its points and pressures are accessors, as on the device.
          const stroke = {penColor: 0, penType: 10, points: fakeAccessor(this.pen.data, uuid, 'points'), pressures: fakeAccessor(this.pen.data, uuid, 'pressures')};
          return ok({...element, stroke} as unknown as FakeElement);
        }
        return ok(element);
      },
      recycleElement: () => undefined,
      recognizeElements: async (elements: Array<{uuid: string}>) =>
        this.pen.recognize(elements.map(el => this.pen.data.get(el.uuid) ?? ({points: [], pressures: []} as StrokeData))),
      modifyPageElements: async (elements: FakeElement[], page: number) => this.modify(this.currentFile, page, elements),
      insertPageElements: async (elements: FakeElement[], page: number) =>
        this.currentFile
          ? this.withNote(
              this.currentFile,
              n => this.onPage(n, page, p => (p.elements = renumber([...p.elements, ...elements.map(el => JSON.parse(JSON.stringify(el)) as FakeElement)]))),
              true,
            )
          : fail('no file open'),
      deletePageElements: async (nums: number[], page: number) =>
        this.currentFile
          ? this.withNote(this.currentFile, n => this.onPage(n, page, p => (p.elements = renumber(p.elements.filter(el => !nums.includes(el.numInPage))))), true)
          : fail('no file open'),
    }),
    PluginFileAPI: this.api('PluginFileAPI', {
      createNote: async ({notePath, template, isPortrait}: {notePath: string; template: string; isPortrait?: boolean}) => {
        if (this.fs.exists(notePath)) return fail(`a file exists at ${notePath}`);
        this.putNote(notePath, [{}], template, isPortrait === false ? {size: {width: A5X_PAGE_SIZE.height, height: A5X_PAGE_SIZE.width}} : {});
        return ok(true);
      },
      openFile: async (path: string, page: number) => {
        if (!this.fs.exists(path)) return fail(`no file at ${path}`);
        this.opened.push({path, page});
        return ok(true);
      },
      getNoteTotalPageNum: async (path: string) => this.withNote(path, n => ok(n.pages.length)),
      insertNotePage: async ({notePath, page, template}: {notePath: string; page: number; template?: string}) =>
        this.withNote(
          notePath,
          n => {
            n.pages.splice(page, 0, blankPage({template}));
            return ok(true);
          },
          true,
        ),
      getNotePageTemplate: async (path: string, page: number) =>
        this.withNote(path, n => (n.pages[page] ? ok({name: n.pages[page].template ?? n.template, md5: ''}) : fail(`no page ${page}`))),
      getKeyWords: async (path: string, pages: number[]) =>
        this.withNote(path, n =>
          ok(pages.flatMap(page => (n.pages[page]?.keywords ?? []).map((keyword, i) => ({keyword, page, index: i + 1})))),
        ),
      insertKeyWord: async (path: string, page: number, keyword: string) =>
        this.withNote(path, n => this.onPage(n, page, p => p.keywords.push(keyword)), true),
      deleteKeyWord: async (path: string, page: number, index: number) =>
        this.withNote(path, n => this.onPage(n, page, p => p.keywords.splice(index - 1, 1)), true),
      getTitles: async (path: string, pages: number[]) =>
        this.withNote(path, n =>
          ok(pages.flatMap(p => [...(n.pages[p]?.titles ?? []), ...(n.pages[p]?.elements ?? []).flatMap(el => (el.title ? [el.title] : []))])),
        ),
      getPageSize: async (path: string, page: number) =>
        this.note(path) ? this.withNote(path, n => (n.pages[page] ? ok(n.size ?? A5X_PAGE_SIZE) : fail(`no page ${page}`))) : ok(A5X_PAGE_SIZE),
      getFileMachineType: async (path: string) => this.withNote(path, n => ok(n.machineType ?? 3)),
      getElements: async (page: number, path: string) =>
        this.withNote(path, n => (n.pages[page] ? ok(n.pages[page].elements) : fail(`no page ${page}`))),
      insertElements: async (path: string, page: number, elements: FakeElement[]) =>
        this.withNote(
          path,
          n => this.onPage(n, page, p => (p.elements = renumber([...p.elements, ...elements.map(el => JSON.parse(JSON.stringify(el)) as FakeElement)]))),
          true,
        ),
      deleteElements: async (path: string, page: number, nums: number[]) =>
        this.withNote(path, n => this.onPage(n, page, p => (p.elements = renumber(p.elements.filter(el => !nums.includes(el.numInPage))))), true),
      modifyElements: async (path: string, page: number, elements: FakeElement[]) => this.modify(path, page, elements),
    }),
    PluginNoteAPI: this.api('PluginNoteAPI', {
      saveCurrentNote: async () => {
        if (!this.currentFile) return fail('no note open');
        this.saves += 1;
        return ok(true);
      },
    }),
    PluginDocAPI: this.api('PluginDocAPI', {}),
  };
}
