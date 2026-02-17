import { Thread, Message, McpServer, LLMModel } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

async function fetchAPI<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    throw new Error(`API error: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

function mapThread(raw: any): Thread {
  return {
    id: raw.thread_id || raw.id,
    title: raw.title || 'New conversation',
    createdAt: raw.created_at || raw.createdAt,
    updatedAt: raw.updated_at || raw.updatedAt,
  };
}

function mapMessage(raw: any): Message {
  return {
    id: raw.id || raw.message_id,
    role: raw.role,
    content: raw.content,
    createdAt: raw.created_at || raw.createdAt,
    toolBlocks: raw.toolBlocks || raw.tool_blocks || [],
  };
}

export async function getThreads(): Promise<Thread[]> {
  const data = await fetchAPI<any[]>("/api/chat/threads");
  return data.map(mapThread);
}

export async function getThread(threadId: string): Promise<{ thread: Thread; messages: Message[] }> {
  const data = await fetchAPI<any>(`/api/chat/threads/${threadId}`);
  return {
    thread: mapThread(data),
    messages: (data.messages || []).map(mapMessage),
  };
}

export async function createThread(title?: string): Promise<Thread> {
  const data = await fetchAPI<any>("/api/chat/threads", {
    method: "POST",
    body: JSON.stringify({ title }),
  });
  return mapThread(data);
}

export async function deleteThread(threadId: string): Promise<void> {
  await fetchAPI<void>(`/api/chat/threads/${threadId}`, { method: "DELETE" });
}

export async function getMcpServers(): Promise<McpServer[]> {
  const res = await fetchAPI<McpServer[] | { servers: McpServer[] }>("/api/mcp/servers");
  return Array.isArray(res) ? res : res.servers;
}

export async function getModels(): Promise<LLMModel[]> {
  return fetchAPI<LLMModel[]>("/api/chat/models");
}

export interface RollbackResult {
  status: string;
  results: {
    subtasks_rolled_back: string[];
    branch_deleted: string | null;
  };
}

export async function rollbackWorkflow(threadId: string): Promise<RollbackResult> {
  return fetchAPI<RollbackResult>("/api/chat/rollback", {
    method: "POST",
    body: JSON.stringify({ thread_id: threadId }),
  });
}

export { API_URL };
