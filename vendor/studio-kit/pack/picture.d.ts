/** A picture as red, green, blue and alpha bytes. */
export interface Picture {
    width: number;
    height: number;
    data: Uint8Array | Uint8ClampedArray;
}
export interface Box {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}
/** The box round everything more solid than `over` inside a part of the picture. Null when it is empty. */
export declare function boxOf({ width, data }: Picture, x: number, y: number, w: number, h: number, over?: number): Box | null;
/** How large a figure is drawn: the side of a square with as much paint in it. Unlike height, it hardly changes when a figure leans or strides. */
export declare function bulkOf({ width, data }: Picture, x: number, y: number, w: number, h: number): number;
/** Where the body is, across: the middle of the paint in the upper part of the figure. Legs swing under it; this is what the eye follows. */
export declare function bodyOf({ width, data }: Picture, x: number, y: number, w: number, box: Box, mine?: (i: number) => boolean): number;
/** The mean colour of the solid part, 0 to 255 each. */
export declare function toneOf({ width, data }: Picture, x: number, y: number, w: number, h: number): [number, number, number];
/** The background was never taken out: the corners are solid. */
export declare function solid({ width, height, data }: Picture): boolean;
