interface ImportMeta {
  hot?: {
    accept: (cb?: (mod: any) => void) => void;
    dispose: (cb: () => void) => void;
    invalidate: () => void;
  };
}
