import SignOutButton from "../../../components/SignOutButton";

// Sandbox pages have no sidebar, so they carry their own sign-out control.
export default function SandboxLayout({ children }: { children: React.ReactNode }) {
  return <><div className="mb-6 flex justify-end"><SignOutButton /></div>{children}</>;
}
