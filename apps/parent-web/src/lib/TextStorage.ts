export interface TextStorage {
  read(): string | null;
  write(value: string): void;
}
