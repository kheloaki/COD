export type AgentStampUser = {
  userId: string
  email?: string | null
}

export function stampAgentOnStatusNotes(
  current: Record<string, string>,
  user: AgentStampUser,
  agentName?: string
): Record<string, string> {
  const name =
    agentName ||
    [user.email?.split("@")[0]].filter(Boolean).join(" ") ||
    "Agent"
  return {
    ...current,
    agent_user_id: user.userId,
    processed_by_user_id: user.userId,
    agent_name: name,
    processed_by_name: name,
  }
}
