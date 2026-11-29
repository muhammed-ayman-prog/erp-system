let fontBase64Promise = null;

async function loadAmiriBase64() {
  if (!fontBase64Promise) {
    fontBase64Promise = (async () => {
      const fontUrl = `${import.meta.env.BASE_URL}fonts/Amiri-Regular.ttf`;
      const response = await fetch(fontUrl);
      if (!response.ok) {
        throw new Error(`Unable to load Arabic PDF font (${response.status}).`);
      }

      const bytes = new Uint8Array(await response.arrayBuffer());
      let binary = "";
      const chunkSize = 0x8000;
      for (let offset = 0; offset < bytes.length; offset += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
      }
      return btoa(binary);
    })().catch((error) => {
      fontBase64Promise = null;
      throw error;
    });
  }

  return fontBase64Promise;
}

export async function registerAmiriFont(doc) {
  if (!doc || typeof doc.addFileToVFS !== "function" || typeof doc.addFont !== "function") {
    throw new TypeError("A valid jsPDF document is required to register the Amiri font.");
  }

  const fontBase64 = await loadAmiriBase64();
  doc.addFileToVFS("Amiri-Regular.ttf", fontBase64);
  doc.addFont("Amiri-Regular.ttf", "Amiri-Regular", "normal");
  return doc;
}
