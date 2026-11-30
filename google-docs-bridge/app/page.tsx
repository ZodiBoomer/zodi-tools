export default function Home() {
  return (
    <main style={{ maxWidth: 760, margin: "64px auto", padding: 32, background: "white", borderRadius: 18, boxShadow: "0 8px 36px #10182812" }}>
      <h1>Google Docs Bridge</h1>
      <p>Passerelle privée pour lire et modifier un document Google Docs précis depuis ChatGPT.</p>
      <h2>Accès limité</h2>
      <ul>
        <li>Document autorisé : celui configuré dans GOOGLE_DOC_ID.</li>
        <li>Portée Google : Google Docs uniquement, sans accès général à Drive.</li>
        <li>Les modifications passent par l’API officielle Google Docs.</li>
        <li>Chaque appel API exige un jeton chiffré obtenu après autorisation Google.</li>
      </ul>
      <p><a href="/api/oauth/start" style={{ display: "inline-block", padding: "12px 18px", background: "#4f46e5", color: "white", borderRadius: 10, textDecoration: "none" }}>Connecter mon compte Google</a></p>
      <p style={{ color: "#667085", fontSize: 14 }}>Ne partage jamais le jeton de connexion. Il donne accès au document configuré.</p>
    </main>
  );
}
