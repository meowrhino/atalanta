// La web y data/ son archivos (assets). Esto solo atiende /admin/api/catalogo:
// lee y guarda data/catalogo.json en GitHub, y GitHub vuelve a publicar la web.
const REPO = "meowrhino/atalanta";
const FILE = `https://api.github.com/repos/${REPO}/contents/data/catalogo.json`;

const b64decode = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, "")), (c) => c.charCodeAt(0)));
const b64encode = (s) => {
  let bin = "";
  for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b);
  return btoa(bin);
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/admin/api/catalogo") return env.ASSETS.fetch(request);

    const gh = (init = {}) =>
      fetch(FILE, {
        ...init,
        headers: {
          authorization: `Bearer ${env.GH_TOKEN}`,
          accept: "application/vnd.github+json",
          "user-agent": "atalanta-admin",
          ...init.headers,
        },
      });

    if (request.method === "GET") {
      const res = await gh();
      if (!res.ok) return new Response(`GitHub respondió ${res.status}`, { status: 502 });
      const { content, sha } = await res.json();
      return Response.json({ ...JSON.parse(b64decode(content)), sha });
    }

    if (request.method === "POST") {
      const { catalogo, sha } = await request.json();
      if (!Array.isArray(catalogo) || !sha) return new Response("Falta el catálogo o el sha", { status: 400 });
      const res = await gh({
        method: "PUT",
        body: JSON.stringify({
          message: `actualizado desde interfaz de stock (${new Date().toISOString()})`,
          content: b64encode(JSON.stringify({ catalogo }, null, 2) + "\n"),
          sha, // si el archivo cambió desde que se abrió /admin/, GitHub responde 409 y no se pisa nada
          committer: { name: "atalanta-bot", email: "atalanta-bot@users.noreply.github.com" },
        }),
      });
      if (res.status === 409) return new Response("El catálogo cambió mientras lo editabas: recarga la página.", { status: 409 });
      if (!res.ok) return new Response(`GitHub respondió ${res.status}`, { status: 502 });
      const { content } = await res.json();
      return Response.json({ sha: content.sha });
    }

    return new Response(null, { status: 405 });
  },
};
