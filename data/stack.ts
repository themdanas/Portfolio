import {
  ChartNoAxesColumnIncreasing, ClipboardCheck, Cpu, Database, Gauge, Layers,
  Puzzle, RefreshCw, ScanSearch, SlidersHorizontal, Trophy, Waypoints, Wrench, Zap,
  type LucideIcon,
} from "lucide-react";

// Local SVGs include custom marks, devicon@2.18.0 (MIT) and simple-icons@16.36.0 (CC0).
// Concepts without a brand use a neutral lucide glyph.
export type StackIcon = { src: string; darkSrc?: string } | { lucide: LucideIcon; solid?: boolean } | { batching: true };

export interface StackItem {
  name: string;
  icon: StackIcon;
}

export interface StackGroup {
  label: string;
  items: StackItem[];
}

const mark = (file: string, darkFile?: string): StackIcon => ({
  src: `/icons/stack/${file}.svg`,
  darkSrc: darkFile ? `/icons/stack/${darkFile}.svg` : undefined,
});

export const stack: StackGroup[] = [
  {
    label: "AI / ML",
    items: [
      { name: "PyTorch", icon: mark("pytorch") },
      { name: "TensorFlow", icon: mark("tensorflow") },
      { name: "Scikit-learn", icon: mark("scikitlearn") },
      { name: "NumPy", icon: mark("numpy") },
      { name: "Hugging Face", icon: mark("huggingface") },
    ],
  },
  {
    label: "LLM Inference",
    items: [
      { name: "Transformers", icon: { lucide: Layers, solid: true } },
      { name: "KV Caching", icon: { lucide: Cpu } },
      { name: "Continuous Batching", icon: { batching: true } },
      { name: "FlashAttention", icon: { lucide: Zap, solid: true } },
    ],
  },
  {
    label: "Agentic AI",
    items: [
      { name: "LangChain", icon: mark("langchain") },
      { name: "LangGraph", icon: mark("langgraph") },
      { name: "Tool Calling", icon: { lucide: Wrench, solid: true } },
      { name: "RAG", icon: { lucide: ScanSearch } },
      { name: "FAISS", icon: { lucide: Waypoints } },
      { name: "Groq", icon: mark("groq") },
    ],
  },
  {
    label: "Fine-tuning",
    items: [
      { name: "LoRA", icon: { lucide: SlidersHorizontal } },
      { name: "PEFT", icon: { lucide: Puzzle } },
      { name: "TRL", icon: { lucide: Trophy } },
      { name: "Accelerate", icon: { lucide: Gauge } },
    ],
  },
  {
    label: "Languages",
    items: [
      { name: "Python", icon: mark("python") },
      { name: "C++", icon: mark("cplusplus") },
      { name: "SQL", icon: { lucide: Database } },
    ],
  },
  {
    label: "Backend & Infrastructure",
    items: [
      { name: "FastAPI", icon: mark("fastapi") },
      { name: "PostgreSQL", icon: mark("postgresql") },
      { name: "Docker", icon: mark("docker") },
      { name: "AWS", icon: mark("aws", "aws-dark") },
      { name: "Git", icon: mark("git") },
      { name: "AsyncIO", icon: { lucide: RefreshCw } },
      { name: "Pydantic", icon: mark("pydantic") },
    ],
  },
  {
    label: "Testing & Evaluation",
    items: [
      { name: "pytest", icon: mark("pytest") },
      { name: "Agent Evaluation", icon: { lucide: ClipboardCheck } },
      { name: "Inference Benchmarking", icon: { lucide: ChartNoAxesColumnIncreasing } },
    ],
  },
];
