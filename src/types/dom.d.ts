/**
 * The app locates elements with querySelector / getElementById, which are typed
 * as `Element`, then reads and writes the HTMLElement and form-control members
 * those elements really have (the markup is authored in this repo, so they are
 * known). Declaring them here keeps the typecheck useful everywhere else.
 *
 * The `this` types mirror lib.dom's HTMLElement handlers, so `e.currentTarget`
 * is usable in handlers assigned to an Element-typed lookup exactly as it is
 * on an HTMLElement.
 */
export {};

declare global {
  interface Element {
    dataset: DOMStringMap;
    style: CSSStyleDeclaration;
    value: string;
    checked: boolean;
    disabled: boolean;
    files: FileList | null;
    width: number;
    height: number;
    onclick: ((this: Element, ev: MouseEvent) => unknown) | null;
    onchange: ((this: Element, ev: Event) => unknown) | null;
    oninput: ((this: Element, ev: Event) => unknown) | null;
    onkeydown: ((this: Element, ev: KeyboardEvent) => unknown) | null;
    onpointerdown: ((this: Element, ev: PointerEvent) => unknown) | null;
    onpointermove: ((this: Element, ev: PointerEvent) => unknown) | null;
    onpointerup: ((this: Element, ev: PointerEvent) => unknown) | null;
    onpointercancel: ((this: Element, ev: PointerEvent) => unknown) | null;
    focus(options?: FocusOptions): void;
    click(): void;
  }

  interface Window {
    __fcKeyHandler?: ((ev: KeyboardEvent) => void) | null;
  }
}
