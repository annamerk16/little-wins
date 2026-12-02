import { redirect } from "next/navigation";

// The timeline is the app's home screen (docs/specs/navigation/sidebar.md).
export default function Home() {
  redirect("/timeline");
}
