import { extractText, getDocumentProxy } from "unpdf";

/** The text layer of a PDF. The file is only held in memory. */
export async function receiptText(bytes: Uint8Array): Promise<string> {
  const pdf = await getDocumentProxy(bytes);
  const { text } = await extractText(pdf, { mergePages: false });
  return text.join("\n");
}
