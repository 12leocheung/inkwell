export type BlockRole = 'title' | 'subtitle' | 'body';

export type Theme = 'light' | 'dark';

/** How a block of text is currently formatted, measured from the DOM. */
export interface StyleSignature {
  bold: boolean;
  underline: boolean;
  italic: boolean;
  /** Font size relative to the document's base size (1 = body text). */
  fontSize: number;
  align: string;
}

export interface RoleStats {
  samples: number;
  bold: number;
  underline: number;
  italic: number;
  sizes: Record<string, number>;
  aligns: Record<string, number>;
}

export interface Profile {
  version: number;
  enabled: boolean;
  roles: Record<BlockRole, RoleStats>;
}

export interface PredictionCss {
  fontSize?: string;
  fontWeight?: string;
  fontStyle?: string;
  textDecoration?: string;
  textAlign?: string;
}

export interface Prediction {
  role: BlockRole;
  samples: number;
  css: PredictionCss;
  labels: string[];
}

export interface BlockPresetState {
  preset: 'normal' | 'title' | 'subtitle' | 'heading' | 'quote';
}

export interface EditorState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikeThrough: boolean;
  unorderedList: boolean;
  orderedList: boolean;
  align: 'left' | 'center' | 'right' | 'justify';
  preset: 'normal' | 'title' | 'subtitle' | 'heading' | 'quote';
  fontSize: number;
  fontFamily: string;
}

export interface Doc {
  id: string;
  title: string;
  html: string;
  updatedAt: number;
}
