import { createSignal, Show } from 'solid-js';

async function getHTML(url: string) {
  try {
    const res = await fetch(`/api/proxy?url=${encodeURIComponent(url)}`);
    const html = await res.text();
    //console.log(html);

    const titleMatch = html.match(/<title>(.*?)<\/title>/);
    var result = `
{
    title: "${titleMatch ? titleMatch[1] : 'No title found'}"
  }

    `;
    console.log(result);
  } catch (err) {
    console.error('Error fetching HTML:', err);
  }
}

export default function Test() {
  const [isLoading, setIsLoading] = createSignal(false);
  const [jsonResult, setJsonResult] = createSignal('');

  const handleClick = async () => {
    setIsLoading(true);
    await getHTML('https://example.com');
    setIsLoading(false);
  };

  return (
    <main class='flex min-h-screen w-full flex-col items-center justify-center gap-4 p-6'>
      {/* Button */}
      <button
        type='button'
        onClick={handleClick}
        disabled={isLoading()}
        class='bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded disabled:opacity-50 disabled:cursor-not-allowed'>
        <Show
          when={!isLoading()}
          fallback={
            <div class='flex items-center gap-2'>
              <div class='h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent'></div>
              Loading...
            </div>
          }>
          Start
        </Show>
      </button>

      {/* JSON Output Field */}
      <textarea
        class='w-[400px] h-[200px] border rounded p-3 font-mono text-sm'
        value={jsonResult()}
        readOnly></textarea>
    </main>
  );
}
