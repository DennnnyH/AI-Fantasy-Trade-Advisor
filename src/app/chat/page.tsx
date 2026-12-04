import { ChatView } from "@/components/chat-view";
import { connection } from "next/server";

export const instant = false;

export default async function ChatPage() {
  await connection();
  return <ChatView />;
}