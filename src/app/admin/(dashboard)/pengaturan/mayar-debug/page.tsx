import WebhookLogsClient from "./WebhookLogsClient";

export const metadata = {
  title: "Webhook Logs | Admin Ela Parfum",
  description: "Pantau log webhook masuk dari Midtrans dan Biteship",
};

export default function MayarDebugPage() {
  return (
    <div style={{ padding: "32px 40px", maxWidth: 1200, margin: "0 auto" }}>
      <WebhookLogsClient />
    </div>
  );
}
