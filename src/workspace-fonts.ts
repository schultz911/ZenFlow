// Fetch typography without making the initial board wait for the font provider.
const workspaceFonts = document.createElement('link');
workspaceFonts.rel = 'stylesheet';
workspaceFonts.href = 'https://fonts.googleapis.com/css2?family=Dancing+Script:wght@600;700&family=Inter:wght@400;500;600;700&display=swap';
workspaceFonts.media = 'print';
workspaceFonts.addEventListener('load', () => { workspaceFonts.media = 'all'; }, { once: true });
document.head.append(workspaceFonts);
