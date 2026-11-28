//=======================================================//
// Example: basic usage of @aswhalen82/baileys
// Run with: node Example/example.js (Node.js >= 20)
//=======================================================//
import makeWASocket, {
    useMultiFileAuthState,
    DisconnectReason
} from "../lib/index.js";
import qrcode from "qrcode-terminal";
import NodeCache from "@cacheable/node-cache";

const msgRetryCounterCache = new NodeCache();
const usePairingCode = process.argv.includes("--pairing-code");

const startSock = async () => {
    const { state, saveCreds } = await useMultiFileAuthState("auth_info");
    const sock = makeWASocket({
        auth: state,
        msgRetryCounterCache,
        generateHighQualityLinkPreview: true
    });

    sock.ev.on("creds.update", saveCreds);

    // pairing code for phones without QR scanning
    if (usePairingCode && !sock.authState.creds.registered) {
        const phoneNumber = process.argv[process.argv.length - 1];
        setTimeout(async () => {
            const code = await sock.requestPairingCode(phoneNumber);
            console.log("Pairing code:", code);
        }, 3000);
    }

    sock.ev.on("connection.update", (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (qr) {
            qrcode.generate(qr, { small: true });
        }
        if (connection === "close") {
            const shouldReconnect =
                lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            if (shouldReconnect) {
                startSock();
            }
        } else if (connection === "open") {
            console.log("Connection opened:", JSON.stringify(sock.user));
        }
    });

    sock.ev.on("messages.upsert", async ({ messages }) => {
        const m = messages[0];
        if (!m.key.fromMe && m.message) {
            console.log("New message from:", m.key.remoteJid);
            await sock.sendMessage(m.key.remoteJid, { text: "Hello from @aswhalen82/baileys!" });
        }
    });
};

startSock();
