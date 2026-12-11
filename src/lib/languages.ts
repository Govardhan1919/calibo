export const LANGUAGES = [
  {
    id: "python",
    label: "Python 3",
    starter: 'print("Hello, Calibo!")\n',
  },
  { id: "javascript", label: "JavaScript (Node.js)", starter: 'console.log("Hello, Calibo!");\n' },
  {
    id: "java",
    label: "Java",
    starter:
      'class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, Calibo!");\n    }\n}\n',
  },
  {
    id: "c",
    label: "C",
    starter: '#include <stdio.h>\n\nint main(void) {\n    printf("Hello, Calibo!\\n");\n    return 0;\n}\n',
  },
  {
    id: "cpp",
    label: "C++",
    starter:
      '#include <iostream>\n\nint main() {\n    std::cout << "Hello, Calibo!" << std::endl;\n    return 0;\n}\n',
  },
] as const;

export type LanguageId = (typeof LANGUAGES)[number]["id"];

export function languageLabel(id: string): string {
  return LANGUAGES.find((l) => l.id === id)?.label ?? id;
}

export function starterFor(id: LanguageId): string {
  return LANGUAGES.find((l) => l.id === id)?.starter ?? "";
}

export interface RunResult {
  ok: boolean;
  /** Program output. */
  stdout: string;
  /** Runtime errors written by the program. */
  stderr: string;
  /** Compiler messages when the program did not compile. */
  compileError: string;
  exitCode: string;
  /** Set when the program could not be run at all. */
  error?: string;
}
