import { ToolBlock, AgentGroup, TimelineItem } from "./types";

export function isAgentGroup(item: TimelineItem): item is AgentGroup {
  return "agent" in item && "tools" in item;
}

export function groupToolBlocks(toolBlocks: ToolBlock[]): TimelineItem[] {
  const result: TimelineItem[] = [];
  const agentMap = new Map<string, AgentGroup>();

  for (const block of toolBlocks) {
    if (block.id.startsWith("agent-")) {
      const group: AgentGroup = { agent: block, tools: [] };
      agentMap.set(block.id, group);
      result.push(group);
    } else if (block.parentAgentId && agentMap.has(block.parentAgentId)) {
      agentMap.get(block.parentAgentId)!.tools.push(block);
    } else {
      result.push(block);
    }
  }

  return result;
}
