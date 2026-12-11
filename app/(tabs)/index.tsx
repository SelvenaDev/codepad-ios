import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { StatusBar } from "expo-status-bar";
import { Alert, Platform, Pressable, useWindowDimensions } from "react-native";
import { useEffect, useMemo, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { ComponentProps } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { runCode, type CodeExecutionResult } from "@/lib/_core/api";

type IconName = ComponentProps<typeof MaterialIcons>["name"];
type FileKind = "tsx" | "ts" | "js" | "json" | "md" | "txt";

type FileItem = {
  id: string;
  name: string;
  path: string;
  folder: string;
  kind: FileKind;
  content: string;
};

type Palette = {
  bg: string;
  panel: string;
  panelRaised: string;
  editor: string;
  text: string;
  muted: string;
  faint: string;
  border: string;
  accent: string;
  accentSoft: string;
  green: string;
  yellow: string;
  pink: string;
  purple: string;
  orange: string;
  code: string;
  lineNumber: string;
  selection: string;
};

const DARK: Palette = {
  bg: "#0B1020",
  panel: "#10182C",
  panelRaised: "#15213A",
  editor: "#0D1425",
  text: "#E6EEF7",
  muted: "#8A9BB4",
  faint: "#52627A",
  border: "#20304A",
  accent: "#22D3EE",
  accentSoft: "#123D4A",
  green: "#7DD3A7",
  yellow: "#F6C85F",
  pink: "#F38BA8",
  purple: "#B7A5F7",
  orange: "#F4A261",
  code: "#D9E4F2",
  lineNumber: "#50617B",
  selection: "#173A51",
};

const LIGHT: Palette = {
  bg: "#F2F6FA",
  panel: "#FFFFFF",
  panelRaised: "#E8F0F6",
  editor: "#FBFDFF",
  text: "#162235",
  muted: "#687990",
  faint: "#9BAABD",
  border: "#D8E3EC",
  accent: "#087F9B",
  accentSoft: "#D8F2F6",
  green: "#18794E",
  yellow: "#A66A00",
  pink: "#C23B63",
  purple: "#6E4DB3",
  orange: "#B85D00",
  code: "#26384E",
  lineNumber: "#9AA9B8",
  selection: "#E1F2F5",
};

const FILES: FileItem[] = [
  {
    id: "app",
    name: "App.tsx",
    path: "src/App.tsx",
    folder: "src",
    kind: "tsx",
    content: `import { SafeAreaView, Text, View } from "react-native";

import { EditorHeader } from "./components/EditorHeader";
import { useWorkspace } from "./hooks/useWorkspace";

export default function App() {
  const { activeFile, openFile } = useWorkspace();

  return (
    <SafeAreaView style={styles.screen}>
      <EditorHeader title="CodePad" />
      <View style={styles.workspace}>
        <Text style={styles.path}>{activeFile.path}</Text>
        <Text onPress={() => openFile("README.md")}>
          Open project notes
        </Text>
      </View>
    </SafeAreaView>
  );
}`,
  },
  {
    id: "editor-header",
    name: "EditorHeader.tsx",
    path: "src/components/EditorHeader.tsx",
    folder: "components",
    kind: "tsx",
    content: `import { Pressable, Text, View } from "react-native";

export function EditorHeader({ title }: { title: string }) {
  return (
    <View style={styles.header}>
      <Text style={styles.wordmark}>CodePad</Text>
      <Pressable accessibilityLabel="Open command palette">
        <Text style={styles.action}>⌘ K</Text>
      </Pressable>
    </View>
  );
}`,
  },
  {
    id: "workspace",
    name: "workspace.ts",
    path: "src/hooks/workspace.ts",
    folder: "hooks",
    kind: "ts",
    content: `import { Alert, Platform, Pressable, useWindowDimensions } from "react-native";
import { useEffect, useMemo, useState } from "react";

export function useWorkspace() {
  const [activeId, setActiveId] = useState("app");
  const activeFile = useMemo(() => files[activeId], [activeId]);

  function openFile(id: string) {
    setActiveId(id);
  }

  return { activeFile, openFile };
}`,
  },
  {
    id: "tokens",
    name: "tokens.ts",
    path: "src/theme/tokens.ts",
    folder: "theme",
    kind: "ts",
    content: `export const colors = {
  ink: "#E6EEF7",
  canvas: "#0B1020",
  cyan: "#22D3EE",
  success: "#7DD3A7",
} as const;

export const spacing = {
  sm: 8,
  md: 16,
  lg: 24,
};`,
  },
  {
    id: "scratch",
    name: "scratch.ts",
    path: "scratch.ts",
    folder: "root",
    kind: "ts",
    content: `const user = "Ryouse1";
const message: string = "Hello, " + user + "!";

console.log(message);
console.log({ ready: true, runtime: "CodePad" });`,
  },
  {
    id: "package",
    name: "package.json",
    path: "package.json",
    folder: "root",
    kind: "json",
    content: `{
  "name": "swiftkite",
  "private": true,
  "scripts": {
    "start": "expo start",
    "check": "tsc --noEmit"
  },
  "dependencies": {
    "expo": "~58.0.26",
    "react": "19.3.0"
  }
}`,
  },
  {
    id: "readme",
    name: "README.md",
    path: "README.md",
    folder: "root",
    kind: "md",
    content: `# SwiftKite

A small mobile workspace for focused edits.

## Commands

- pnpm start
- pnpm check

Keep changes small, visible, and easy to review.`,
  },
];

const STORAGE_KEY = "codepad.workspace.v1";

const NESTED_FOLDERS = [
  { id: "components", name: "components", files: ["editor-header"] },
  { id: "hooks", name: "hooks", files: ["workspace"] },
  { id: "theme", name: "theme", files: ["tokens"] },
];

const KEYWORDS = new Set([
  "import",
  "from",
  "export",
  "default",
  "const",
  "function",
  "return",
  "type",
  "interface",
  "extends",
  "new",
  "true",
  "false",
  "null",
  "async",
  "await",
  "as",
]);

function Icon({ name, size = 20, color, style }: { name: IconName; size?: number; color: string; style?: object }) {
  return <MaterialIcons name={name} size={size} color={color} style={style} />;
}

function fileColor(kind: FileKind, palette: Palette) {
  if (kind === "tsx") return palette.accent;
  if (kind === "ts") return palette.purple;
  if (kind === "json") return palette.yellow;
  if (kind === "js") return palette.orange;
  if (kind === "txt") return palette.muted;
  return palette.orange;
}

function highlightLine(line: string, palette: Palette) {
  const parts = line.split(/(\/\/.*$|"[^"]*"|'[^']*'|`[^`]*`|\b(?:import|from|export|default|const|function|return|type|interface|extends|new|true|false|null|async|await|as)\b|\b\d+\b)/g);

  return parts.map((part, index) => {
    const trimmed = part.trim();
    let color = palette.code;
    if (part.startsWith("//")) color = palette.faint;
    else if (/^["'`]/.test(part)) color = palette.green;
    else if (KEYWORDS.has(trimmed)) color = palette.purple;
    else if (/^[A-Za-z_$][\w$]*$/.test(trimmed)) color = palette.pink;
    else if (/^\d+$/.test(trimmed)) color = palette.orange;
    return (
      <Text key={`${part}-${index}`} style={{ color }}>
        {part}
      </Text>
    );
  });
}

export default function HomeScreen() {
  const [dark, setDark] = useState(true);
  const palette = dark ? DARK : LIGHT;
  const { width } = useWindowDimensions();
  const [files, setFiles] = useState<FileItem[]>(FILES);
  const [activeId, setActiveId] = useState("scratch");
  const [openTabs, setOpenTabs] = useState(["app", "scratch"]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ src: true, components: false, hooks: false, theme: false });
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [running, setRunning] = useState(false);
  const [execution, setExecution] = useState<CodeExecutionResult | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((saved) => {
      if (!saved) return;
      try {
        const parsed = JSON.parse(saved) as FileItem[];
        if (Array.isArray(parsed) && parsed.length) setFiles(parsed);
      } catch { /* use the starter workspace */ }
    });
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(files)).catch(() => undefined);
  }, [files]);

  const activeFile = files.find((file) => file.id === activeId) ?? files[0];
  const activeContent = drafts[activeFile.id] ?? activeFile.content;
  const isDirty = activeContent !== activeFile.content;
  const activeParent = activeFile.path.split("/").slice(0, -1).join(" / ") || "root";

  const searchResults = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return files;
    return files.filter((file) => {
      const content = drafts[file.id] ?? file.content;
      return file.name.toLowerCase().includes(value) || file.path.toLowerCase().includes(value) || content.toLowerCase().includes(value);
    });
  }, [drafts, files, query]);

  function openFile(id: string) {
    setActiveId(id);
    setOpenTabs((tabs) => (tabs.includes(id) ? tabs : [...tabs, id]));
    setEditing(false);
  }

  function closeTab(id: string) {
    if (openTabs.length === 1) return;
    const nextTabs = openTabs.filter((tab) => tab !== id);
    setOpenTabs(nextTabs);
    if (activeId === id) setActiveId(nextTabs[nextTabs.length - 1]);
  }

  function toggleFolder(id: string) {
    setExpanded((current) => ({ ...current, [id]: !current[id] }));
  }

  function updateDraft(value: string) {
    setDrafts((current) => ({ ...current, [activeFile.id]: value }));
  }

  function saveActiveFile() {
    if (!isDirty) return;
    setFiles((current) => current.map((file) => file.id === activeFile.id ? { ...file, content: activeContent } : file));
    setDrafts((current) => { const next = { ...current }; delete next[activeFile.id]; return next; });
    setEditing(false);
  }

  function askForName(title: string, defaultValue: string, callback: (value: string) => void) {
    if (Platform.OS === "ios") {
      Alert.prompt(title, undefined, (value) => { const trimmed = value.trim(); if (trimmed) callback(trimmed); }, "plain-text", defaultValue);
    } else {
      const value = globalThis.prompt?.(title, defaultValue);
      if (value?.trim()) callback(value.trim());
    }
  }

  function createFile() {
    askForName("New file", "untitled.ts", (name) => {
      const safeName = name.replace(/[\\/]/g, "-");
      const id = `${Date.now()}-${safeName}`;
      const kind = safeName.endsWith(".tsx") ? "tsx" : safeName.endsWith(".ts") ? "ts" : safeName.endsWith(".js") ? "js" : safeName.endsWith(".json") ? "json" : safeName.endsWith(".md") ? "md" : "txt";
      const file: FileItem = { id, name: safeName, path: safeName, folder: "root", kind, content: "" };
      setFiles((current) => [...current, file]);
      setActiveId(id);
      setOpenTabs((tabs) => [...tabs, id]);
      setEditing(true);
    });
  }

  function renameFile(file: FileItem) {
    askForName("Rename file", file.name, (name) => {
      setFiles((current) => current.map((item) => item.id === file.id ? { ...item, name, path: item.folder === "root" ? name : `${item.folder}/${name}` } : item));
    });
  }

  function deleteFile(file: FileItem) {
    const remove = () => {
      setFiles((current) => current.filter((item) => item.id !== file.id));
      setDrafts((current) => { const next = { ...current }; delete next[file.id]; return next; });
      setOpenTabs((tabs) => {
        const next = tabs.filter((tab) => tab !== file.id);
        if (activeId === file.id && next.length) setActiveId(next[next.length - 1]);
        return next.length ? next : [files.find((item) => item.id !== file.id)?.id ?? "scratch"];
      });
    };
    if (Platform.OS === "web") remove();
    else Alert.alert("Delete file?", file.path, [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: remove }]);
  }

  async function runActiveCode() {
    if (activeFile.kind !== "ts" && activeFile.kind !== "tsx") {
      setExecution({ ok: false, output: "", error: "Run supports TypeScript and TSX files only", durationMs: 0 });
      return;
    }
    setRunning(true);
    setExecution(null);
    try {
      const result = await runCode(activeContent, activeFile.kind === "tsx" ? "tsx" : "typescript");
      setExecution(result);
    } catch (error) {
      setExecution({ ok: false, output: "", error: error instanceof Error ? error.message : "Could not reach the execution server", durationMs: 0 });
    } finally {
      setRunning(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]} edges={["top", "left", "right", "bottom"]}>
      <StatusBar style={dark ? "light" : "dark"} />
      <View style={styles.container}>
        <View style={[styles.header, { backgroundColor: palette.panel, borderBottomColor: palette.border }]}>
          <View style={[styles.logo, { backgroundColor: palette.accent }]}>
            <Text style={styles.logoText}>{"</>"}</Text>
          </View>
          <View style={styles.headerCopy}>
            <Text style={[styles.appName, { color: palette.text }]}>CodePad</Text>
            <Text style={[styles.workspaceName, { color: palette.muted }]}>swiftkite / workspace</Text>
          </View>
          <Pressable
            accessibilityLabel="Search project"
            onPress={() => setSearchOpen((value) => !value)}
            style={({ pressed }) => [styles.headerButton, { backgroundColor: pressed ? palette.accentSoft : palette.panelRaised }]}
          >
            <Icon name="search" size={21} color={palette.text} />
          </Pressable>
          <Pressable
            accessibilityLabel="Toggle theme"
            onPress={() => setDark((value) => !value)}
            style={({ pressed }) => [styles.headerButton, { backgroundColor: pressed ? palette.accentSoft : palette.panelRaised }]}
          >
            <Icon name={dark ? "light-mode" : "dark-mode"} size={20} color={palette.accent} />
          </Pressable>
        </View>

        {searchOpen && (
          <View style={[styles.searchTray, { backgroundColor: palette.panelRaised, borderBottomColor: palette.border }]}>
            <Icon name="search" size={18} color={palette.accent} />
            <TextInput
              autoFocus
              value={query}
              onChangeText={setQuery}
              placeholder="Search files and code"
              placeholderTextColor={palette.muted}
              style={[styles.searchInput, { color: palette.text }]}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery("")} accessibilityLabel="Clear search" hitSlop={8}>
                <Icon name="close" size={18} color={palette.muted} />
              </Pressable>
            )}
          </View>
        )}

        <View style={[styles.explorer, { backgroundColor: palette.panel, borderBottomColor: palette.border }]}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <Icon name={searchOpen ? "manage-search" : "folder-open"} size={16} color={palette.accent} />
              <Text style={[styles.sectionTitle, { color: palette.text }]}>{searchOpen ? "SEARCH RESULTS" : "EXPLORER"}</Text>
            </View>
            <View style={styles.sectionActions}>
              <Text style={[styles.sectionMeta, { color: palette.muted }]}>{searchOpen ? `${searchResults.length} files` : `${files.length} files`}</Text>
              {!searchOpen && <Pressable onPress={createFile} accessibilityLabel="Create file" hitSlop={8}><Icon name="add" size={20} color={palette.accent} /></Pressable>}
            </View>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.treeContent}>
            {searchOpen ? (
              searchResults.length ? (
                searchResults.map((file) => (
                  <FileRow key={file.id} file={file} active={file.id === activeId} palette={palette} onPress={() => openFile(file.id)} onRename={() => renameFile(file)} onDelete={() => deleteFile(file)} />
                ))
              ) : (
                <View style={styles.emptySearch}>
                  <Icon name="search-off" size={24} color={palette.faint} />
                  <Text style={[styles.emptyText, { color: palette.muted }]}>No matching files</Text>
                </View>
              )
            ) : (
              <>
                <View style={styles.rootRow}>
                  <Icon name="keyboard-arrow-down" size={18} color={palette.accent} />
                  <Icon name="folder" size={17} color={palette.yellow} />
                  <Text style={[styles.rootText, { color: palette.text }]}>swiftkite</Text>
                  <Text style={[styles.rootMeta, { color: palette.muted }]}>main</Text>
                </View>
                <View>
                  <Pressable onPress={() => toggleFolder("src")} style={styles.folderRow}>
                    <Icon name={expanded.src ? "keyboard-arrow-down" : "keyboard-arrow-right"} size={18} color={palette.muted} />
                    <Icon name={expanded.src ? "folder-open" : "folder"} size={17} color={palette.yellow} />
                    <Text style={[styles.fileName, { color: palette.text }]}>src</Text>
                    <Text style={[styles.count, { color: palette.faint }]}>4</Text>
                  </Pressable>
                  {expanded.src && (
                    <>
                      <FileRow file={files[0]} active={files[0].id === activeId} palette={palette} onPress={() => openFile(files[0].id)} onRename={() => renameFile(files[0])} onDelete={() => deleteFile(files[0])} nested />
                      {NESTED_FOLDERS.map((folder) => (
                        <View key={folder.id}>
                          <Pressable onPress={() => toggleFolder(folder.id)} style={[styles.folderRow, styles.nestedFolderRow]}>
                            <Icon name={expanded[folder.id] ? "keyboard-arrow-down" : "keyboard-arrow-right"} size={18} color={palette.muted} />
                            <Icon name={expanded[folder.id] ? "folder-open" : "folder"} size={17} color={palette.yellow} />
                            <Text style={[styles.fileName, { color: palette.text }]}>{folder.name}</Text>
                            <Text style={[styles.count, { color: palette.faint }]}>{folder.files.length}</Text>
                          </Pressable>
                          {expanded[folder.id] && folder.files.map((fileId) => {
                            const file = FILES.find((candidate) => candidate.id === fileId);
                            if (!file) return null;
                            return <FileRow key={`${folder.id}-${file.id}`} file={file} active={file.id === activeId} palette={palette} onPress={() => openFile(file.id)} onRename={() => renameFile(file)} onDelete={() => deleteFile(file)} nested indent={82} />;
                          })}
                        </View>
                      ))}
                    </>
                  )}
                </View>
                {files.filter((file) => file.folder === "root").map((file) => (
                  <FileRow key={file.id} file={file} active={file.id === activeId} palette={palette} onPress={() => openFile(file.id)} onRename={() => renameFile(file)} onDelete={() => deleteFile(file)} />
                ))}
              </>
            )}
          </ScrollView>
        </View>

        <View style={[styles.editor, { backgroundColor: palette.editor }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.tabs, { borderBottomColor: palette.border, backgroundColor: palette.panel }]} contentContainerStyle={styles.tabsContent}>
            {openTabs.map((tabId) => {
              const file = files.find((candidate) => candidate.id === tabId);
              if (!file) return null;
              const selected = file.id === activeId;
              const dirty = (drafts[file.id] ?? file.content) !== file.content;
              return (
                <Pressable key={file.id} onPress={() => openFile(file.id)} style={[styles.tab, selected && { backgroundColor: palette.editor, borderTopColor: palette.accent }]}>
                  <View style={[styles.fileDot, { backgroundColor: fileColor(file.kind, palette) }]} />
                  <Text numberOfLines={1} style={[styles.tabText, { color: selected ? palette.text : palette.muted }]}>{file.name}</Text>
                  {dirty && <Text style={[styles.dirtyDot, { color: palette.accent }]}>●</Text>}
                  <Pressable onPress={() => closeTab(file.id)} hitSlop={8} accessibilityLabel={`Close ${file.name}`}>
                    <Icon name="close" size={15} color={selected ? palette.muted : palette.faint} />
                  </Pressable>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={[styles.editorToolbar, { borderBottomColor: palette.border }]}>
            <View style={styles.breadcrumbs}>
              <Text style={[styles.breadcrumbMuted, { color: palette.muted }]}>{activeParent}</Text>
              <Icon name="chevron-right" size={14} color={palette.faint} />
              <Text style={[styles.breadcrumb, { color: palette.text }]}>{activeFile.name}</Text>
              {isDirty && <Text style={[styles.unsavedLabel, { color: palette.accent }]}>UNSAVED</Text>}
            </View>
            <View style={styles.editorActions}>
              <Pressable disabled={running} onPress={runActiveCode} style={({ pressed }) => [styles.runButton, { backgroundColor: pressed ? palette.accentSoft : palette.accent, opacity: running ? 0.6 : 1 }]}>
                <Icon name={running ? "hourglass-top" : "play-arrow"} size={17} color={dark ? "#06131B" : "#FFFFFF"} />
                <Text style={[styles.runButtonText, { color: dark ? "#06131B" : "#FFFFFF" }]}>{running ? "Run…" : "Run"}</Text>
              </Pressable>
              {isDirty && <Pressable onPress={saveActiveFile} style={({ pressed }) => [styles.editButton, { backgroundColor: pressed ? palette.accentSoft : "transparent" }]}><Icon name="save" size={17} color={palette.green} /><Text style={[styles.editButtonText, { color: palette.green }]}>Save</Text></Pressable>}
              <Pressable onPress={() => setEditing((value) => !value)} style={({ pressed }) => [styles.editButton, { backgroundColor: pressed ? palette.accentSoft : "transparent" }]}>
                <Icon name={editing ? "done" : "edit"} size={17} color={palette.accent} />
                <Text style={[styles.editButtonText, { color: palette.accent }]}>{editing ? "Done" : "Edit"}</Text>
              </Pressable>
            </View>
          </View>

          {execution && (
            <View style={[styles.executionPanel, { backgroundColor: palette.panelRaised, borderBottomColor: palette.border }]}>
              <View style={styles.executionHeader}>
                <View style={styles.statusGroup}>
                  <Icon name={execution.ok ? "check-circle" : "error"} size={16} color={execution.ok ? palette.green : palette.pink} />
                  <Text style={[styles.executionTitle, { color: palette.text }]}>{execution.ok ? "Execution complete" : "Execution failed"}</Text>
                  <Text style={[styles.executionTime, { color: palette.muted }]}>{execution.durationMs}ms</Text>
                </View>
                <Pressable onPress={() => setExecution(null)} hitSlop={8} accessibilityLabel="Close execution output">
                  <Icon name="close" size={17} color={palette.muted} />
                </Pressable>
              </View>
              {!!execution.output && <Text selectable style={[styles.executionOutput, { color: palette.code }]}>{execution.output}</Text>}
              {!!execution.error && <Text selectable style={[styles.executionError, { color: palette.pink }]}>{execution.error}</Text>}
              {!execution.output && !execution.error && <Text style={[styles.executionEmpty, { color: palette.muted }]}>No console output</Text>}
            </View>
          )}

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.codeHorizontal}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.codeVertical} keyboardShouldPersistTaps="handled">
              {editing ? (
                <View style={styles.editCodeRow}>
                  <View style={styles.lineNumbers}>
                    {activeContent.split("\n").map((_, index) => (
                      <Text key={index} style={[styles.lineNumber, { color: palette.lineNumber }]}>{String(index + 1).padStart(2, "0")}</Text>
                    ))}
                  </View>
                  <TextInput
                    multiline
                    value={activeContent}
                    onChangeText={updateDraft}
                    autoCapitalize="none"
                    autoCorrect={false}
                    spellCheck={false}
                    textAlignVertical="top"
                    selectionColor={palette.accent}
                    style={[styles.codeInput, { color: palette.code }]}
                  />
                </View>
              ) : (
                activeContent.split("\n").map((line, index) => (
                  <View key={`${activeFile.id}-${index}`} style={[styles.codeLine, index === 0 && styles.firstCodeLine]}>
                    <Text style={[styles.lineNumber, { color: palette.lineNumber }]}>{String(index + 1).padStart(2, "0")}</Text>
                    <Text style={[styles.codeText, { color: palette.code }]}>{highlightLine(line, palette)}</Text>
                  </View>
                ))
              )}
            </ScrollView>
          </ScrollView>
        </View>

        <View style={[styles.statusBar, { backgroundColor: palette.panelRaised, borderTopColor: palette.border }]}>
          <View style={styles.statusGroup}>
            <Icon name="call-split" size={14} color={palette.accent} />
            <Text style={[styles.statusText, { color: palette.text }]}>main</Text>
            <Text style={[styles.statusText, { color: palette.muted }]}>·</Text>
            <Text style={[styles.statusText, { color: palette.muted }]}>synced</Text>
          </View>
          <View style={styles.statusGroup}>
            <Icon name="error-outline" size={14} color={palette.green} />
            <Text style={[styles.statusText, { color: palette.text }]}>0</Text>
            <Icon name="warning-amber" size={14} color={palette.yellow} />
            <Text style={[styles.statusText, { color: palette.text }]}>0</Text>
            <Text style={[styles.statusText, { color: palette.muted }]}>{activeFile.kind === "tsx" ? "TypeScript React" : activeFile.kind.toUpperCase()}</Text>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

function FileRow({ file, active, palette, onPress, onRename, onDelete, nested = false, indent }: { file: FileItem; active: boolean; palette: Palette; onPress: () => void; onRename: () => void; onDelete: () => void; nested?: boolean; indent?: number }) {
  return <Pressable onPress={onPress} onLongPress={onRename} style={({ pressed }) => [styles.fileRow, { paddingLeft: indent ?? (nested ? 58 : 16) }, active && { backgroundColor: palette.selection, borderLeftColor: palette.accent }, pressed && { opacity: 0.75 }]}>
    <View style={[styles.fileDot, { backgroundColor: fileColor(file.kind, palette) }]} />
    <Text style={[styles.fileName, { color: active ? palette.text : palette.muted }]}>{file.name}</Text>
    <Pressable onPress={onRename} hitSlop={8} accessibilityLabel={`Rename ${file.name}`}><Icon name="edit" size={15} color={palette.faint} /></Pressable>
    <Pressable onPress={onDelete} hitSlop={8} accessibilityLabel={`Delete ${file.name}`}><Icon name="delete-outline" size={17} color={palette.pink} /></Pressable>
    {active && <Icon name="chevron-right" size={16} color={palette.accent} />}
  </Pressable>;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1 },
  header: { minHeight: 68, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 10, borderBottomWidth: 1 },
  logo: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  logoText: { color: "#06131B", fontSize: 13, fontWeight: "800", letterSpacing: -1 },
  headerCopy: { flex: 1, gap: 2 },
  appName: { fontSize: 16, fontWeight: "800", letterSpacing: 0.2 },
  workspaceName: { fontSize: 11, fontWeight: "500", letterSpacing: 0.2 },
  headerButton: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  searchTray: { minHeight: 52, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 10, borderBottomWidth: 1 },
  searchInput: { flex: 1, height: 42, fontSize: 14, fontWeight: "500" },
  explorer: { height: 226, borderBottomWidth: 1 },
  sectionHeader: { height: 42, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionActions: { flexDirection: "row", alignItems: "center", gap: 12 },
  sectionTitle: { fontSize: 11, fontWeight: "800", letterSpacing: 1.4 },
  sectionMeta: { fontSize: 10, fontWeight: "700", letterSpacing: 0.8 },
  treeContent: { paddingBottom: 14 },
  rootRow: { height: 32, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 7 },
  rootText: { fontSize: 13, fontWeight: "800", flex: 1 },
  rootMeta: { fontSize: 11, marginRight: 3 },
  folderRow: { minHeight: 44, paddingLeft: 16, paddingRight: 16, flexDirection: "row", alignItems: "center", gap: 6 },
  nestedFolderRow: { paddingLeft: 40 },
  fileRow: { minHeight: 44, paddingRight: 16, flexDirection: "row", alignItems: "center", gap: 8, borderLeftWidth: 2, borderLeftColor: "transparent" },
  fileName: { flex: 1, fontSize: 13, fontWeight: "600" },
  count: { fontSize: 10, fontWeight: "700" },
  fileDot: { width: 7, height: 7, borderRadius: 4 },
  emptySearch: { minHeight: 100, alignItems: "center", justifyContent: "center", gap: 8 },
  emptyText: { fontSize: 12, fontWeight: "600" },
  editor: { flex: 1, minHeight: 0 },
  tabs: { maxHeight: 43, borderBottomWidth: 1 },
  tabsContent: { minWidth: "100%" },
  tab: { minWidth: 132, height: 42, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 7, borderTopWidth: 2, borderTopColor: "transparent" },
  tabText: { flex: 1, fontSize: 12, fontWeight: "700" },
  dirtyDot: { fontSize: 10 },
  editorToolbar: { minHeight: 42, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1 },
  breadcrumbs: { flexDirection: "row", alignItems: "center", gap: 5, flex: 1 },
  breadcrumbMuted: { fontSize: 11, fontWeight: "600" },
  breadcrumb: { fontSize: 11, fontWeight: "800" },
  unsavedLabel: { fontSize: 9, fontWeight: "800", letterSpacing: 0.6, marginLeft: 5 },
  editorActions: { flexDirection: "row", alignItems: "center", gap: 4 },
  runButton: { minHeight: 36, paddingHorizontal: 11, borderRadius: 9, flexDirection: "row", alignItems: "center", gap: 5 },
  runButtonText: { fontSize: 12, fontWeight: "900" },
  editButton: { minHeight: 44, paddingHorizontal: 8, borderRadius: 8, flexDirection: "row", alignItems: "center", gap: 5 },
  editButtonText: { fontSize: 12, fontWeight: "800" },
  executionPanel: { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, gap: 7 },
  executionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  executionTitle: { fontSize: 12, fontWeight: "800" },
  executionTime: { fontSize: 10, fontWeight: "700" },
  executionOutput: { fontFamily: "monospace", fontSize: 12, lineHeight: 18 },
  executionError: { fontFamily: "monospace", fontSize: 12, lineHeight: 18 },
  executionEmpty: { fontSize: 12, fontWeight: "600" },
  codeHorizontal: { minWidth: "100%", paddingRight: 28 },
  codeVertical: { paddingTop: 12, paddingBottom: 24, minWidth: 500 },
  codeLine: { minHeight: 22, paddingRight: 18, flexDirection: "row", alignItems: "flex-start" },
  firstCodeLine: { paddingTop: 1 },
  lineNumber: { width: 38, textAlign: "right", paddingRight: 12, fontFamily: "monospace", fontSize: 11, lineHeight: 22 },
  codeText: { fontFamily: "monospace", fontSize: 13, lineHeight: 22, letterSpacing: -0.2 },
  editCodeRow: { flexDirection: "row", alignItems: "flex-start" },
  lineNumbers: { paddingTop: 1 },
  codeInput: { minWidth: 470, minHeight: 320, padding: 0, margin: 0, fontFamily: "monospace", fontSize: 13, lineHeight: 22, letterSpacing: -0.2 },
  statusBar: { height: 31, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: 1 },
  statusGroup: { flexDirection: "row", alignItems: "center", gap: 5 },
  statusText: { fontSize: 10, fontWeight: "700" },
});
