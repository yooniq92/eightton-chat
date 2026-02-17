export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolBlocks?: ToolBlock[];
  createdAt: string;
}

export interface ToolBlock {
  id: string;
  toolName: string;
  toolInput: Record<string, unknown>;
  toolOutput?: unknown;
  status: "running" | "completed" | "error";
  server?: string;
  icon?: string;
  parentAgentId?: string;
}

export interface AgentGroup {
  agent: ToolBlock;
  tools: ToolBlock[];
}

export type TimelineItem = AgentGroup | ToolBlock;

export interface McpServer {
  name: string;
  icon: string;
  tools?: string[];
}

export interface Thread {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatRequest {
  thread_id: string;
  message: string;
  model?: string;
}

export interface LLMModel {
  id: string;
  name: string;
  provider: string;
}

export type SSEEvent =
  | { type: "token"; content: string }
  | { type: "subagent_token"; content: string; agent: string }
  | { type: "agent_start"; agent: string; server?: string; icon?: string }
  | { type: "agent_end"; agent: string; server?: string; icon?: string }
  | { type: "tool_start"; tool_name: string; tool_input: Record<string, unknown>; server?: string; icon?: string; parent_agent?: string }
  | { type: "tool_end"; tool_name: string; tool_output: unknown; server?: string; icon?: string; parent_agent?: string }
  | { type: "done"; thread_id: string }
  | { type: "error"; message: string };

