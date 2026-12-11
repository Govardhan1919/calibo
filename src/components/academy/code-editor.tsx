import CodeMirror from "@uiw/react-codemirror";
import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";

function extensionFor(language: string) {
  if (language === "python") return [python()];
  if (language === "javascript") return [javascript()];
  if (language === "java") return [java()];
  return [cpp()];
}

export default function CodeEditor({
  value,
  onChange,
  language,
  readOnly = false,
  height = "360px",
}: {
  value: string;
  onChange?: (v: string) => void;
  language: string;
  readOnly?: boolean;
  height?: string;
}) {
  return (
    <CodeMirror
      value={value}
      height={height}
      theme="dark"
      extensions={extensionFor(language)}
      editable={!readOnly}
      readOnly={readOnly}
      {...(onChange ? { onChange } : {})}
      aria-label="Code editor"
      className="overflow-hidden rounded-lg border font-mono text-sm"
    />
  );
}
