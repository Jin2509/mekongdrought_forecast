declare module "mapshaper" {
  const mapshaper: {
    runCommands(commands: string): Promise<void>;
  };
  export default mapshaper;
}
declare module "polylabel" {
  export default function polylabel(polygon: number[][][], precision?: number): [number, number];
}
