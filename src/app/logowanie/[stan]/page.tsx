import { notFound } from "next/navigation";
import { messages } from "../messages";
import Login from "../Login";
export const instant = false;
export function generateStaticParams() {
  return Object.keys(messages).map((stan) => ({ stan }));
}
export default async function Page({
  params,
}: {
  params: Promise<{ stan: string }>;
}) {
  const { stan } = await params;
  if (!Object.hasOwn(messages, stan)) notFound();
  return <Login initial={messages[stan as keyof typeof messages]} />;
}
