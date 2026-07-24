// Aiguillage par nom de domaine (Host header) entre plusieurs apps Node.js
// qui partagent un seul environnement Node.js Infomaniak (1 process, 1 port).
//
// Structure attendue sur le serveur (dossiers frères de celui-ci) :
//   ~/sites/gateway                     <- ce projet
//   ~/sites/planif.aeleicards.ch        <- app Planification (repo travel_planning)
//   ~/sites/kanji.aeleicards.ch         <- app Kanji
//
// Chaque app expose son traitement de requête via `src/handler.js`
// (module.exports = async function handleRequest(req, res) {...}),
// sans faire de `.listen()` elle-même quand elle est chargée d'ici.
const http = require('http');
const path = require('path');

const PORT = process.env.PORT || 8080;

const ROUTES = [
    { match: (host) => host.startsWith('kanji.'), load: () => require(path.join('..', 'kanji.aeleicards.ch', 'src', 'handler')) },
    { match: (host) => host.startsWith('planif.'), load: () => require(path.join('..', 'planif.aeleicards.ch', 'src', 'handler')) },
];

// Chargés une seule fois au démarrage (pas à chaque requête)
const handlers = ROUTES.map(route => ({ ...route, handler: route.load() }));

function notFound(res) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Domaine non reconnu par le gateway.');
}

const server = http.createServer(async (req, res) => {
    const host = (req.headers.host || '').toLowerCase().split(':')[0];
    const route = handlers.find(r => r.match(host));

    if (!route) return notFound(res);

    try {
        await route.handler(req, res);
    } catch (err) {
        // Une erreur non rattrapée dans une app ne doit pas faire tomber
        // le process partagé (donc l'autre app avec).
        console.error(`[gateway] Erreur non gérée pour host="${host}":`, err);
        if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'text/plain' });
            res.end('Internal Server Error');
        }
    }
});

server.on('clientError', (err, socket) => {
    if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});

server.listen(PORT, () => {
    console.log(`Gateway running at http://localhost:${PORT}/`);
});
