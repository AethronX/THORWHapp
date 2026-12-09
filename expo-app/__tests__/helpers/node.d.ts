/**
 * The few Node APIs the tests use to read the repository (sources, app.json,
 * installed packages' manifests). Declared here, not via @types/node, so the
 * app's own code keeps React Native's globals (e.g. setTimeout's type).
 */
declare module 'fs' {
  interface Dirent {
    name: string;
    isFile(): boolean;
    isDirectory(): boolean;
  }
  export function readFileSync(path: string, encoding: 'utf8'): string;
  export function readdirSync(path: string): string[];
  export function readdirSync(path: string, options: { withFileTypes: true }): Dirent[];
  export function statSync(path: string): { isDirectory(): boolean };
  export function existsSync(path: string): boolean;
}

declare module 'path' {
  export function join(...parts: string[]): string;
  export function relative(from: string, to: string): string;
  export function resolve(...parts: string[]): string;
  export function dirname(path: string): string;
}

declare const __dirname: string;
