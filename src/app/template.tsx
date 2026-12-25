import { RouteFocus } from "@/components/studio/RouteFocus";

export default function Template({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <RouteFocus />
      {children}
    </>
  );
}
