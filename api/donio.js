export default async function handler(req, res) {
  try {
    const response = await fetch("https://donio.sk/pomozte-nam-do-korey", {
      headers: {
        "User-Agent": "Mozilla/5.0"
      }
    });

    const html = await response.text();

    // TEMP debug (we'll parse later)
    res.status(200).json({ html });

  } catch (err) {
    res.status(500).json({ error: err.toString() });
  }
}
