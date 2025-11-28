import { createSignal, For, Show } from 'solid-js';

type AssetType = 'image' | 'music' | 'video';
type XlsxField = { title: string; field: string };

// Fungsi untuk mengambil HTML dari URL
async function getHTML(url: string) {
  try {
    const res = await fetch(`/api/proxy?url=${encodeURIComponent(url)}`);
    const html = await res.text();
    return html;
  } catch (err) {
    console.error('Error fetching HTML:', err);
    return null;
  }
}

// Fungsi untuk parsing HTML dan mengekstrak data
function parseHTML(html: string, jsonFormat: string) {
  try {
    // Buat DOM parser untuk mengekstrak elemen
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    // Data yang akan diisi dengan hasil scraping
    const scrapedData: any = {};

    // Parse format JSON yang diinginkan user
    const formatObj = JSON.parse(jsonFormat);

    // Fungsi rekursif untuk mengisi data berdasarkan format
    function fillData(obj: any, target: any) {
      for (const [key, value] of Object.entries(obj)) {
        if (typeof value === 'string') {
          // Jika value adalah string, coba ekstrak dari HTML
          target[key] = extractDataFromHTML(doc, value);
        } else if (typeof value === 'object' && value !== null) {
          // Jika value adalah object, buat nested object
          target[key] = Array.isArray(value) ? [] : {};
          fillData(value, target[key]);
        } else {
          // Jika bukan string atau object, copy langsung
          target[key] = value;
        }
      }
    }

    fillData(formatObj, scrapedData);

    return scrapedData;
  } catch (error) {
    console.error('Error parsing HTML:', error);
    return null;
  }
}

// Fungsi untuk mengekstrak data dari HTML berdasarkan selector/variable
function extractDataFromHTML(doc: Document, selector: string): any {
  // Mapping variable ke selector CSS yang umum
  const selectorMap: { [key: string]: string } = {
    title: 'title',
    myvariable: 'body', // default, bisa disesuaikan
    heading: 'h1, h2, h3',
    paragraph: 'p',
    links: 'a',
    images: 'img',
    content: '.content, .main, #content, #main',
    article: 'article, .article, .post',
  };

  const actualSelector = selectorMap[selector] || selector;

  try {
    // Coba sebagai CSS selector pertama
    const element = doc.querySelector(actualSelector);
    if (element) {
      if (selector === 'images') {
        // Kumpulkan semua src gambar
        const images = Array.from(doc.querySelectorAll('img'));
        return images
          .map((img) => img.getAttribute('src') || img.getAttribute('data-src'))
          .filter(Boolean);
      } else if (selector === 'links') {
        // Kumpulkan semua link
        const links = Array.from(doc.querySelectorAll('a'));
        return links
          .map((link) => ({
            text: link.textContent?.trim(),
            href: link.getAttribute('href'),
          }))
          .filter((link) => link.text && link.href);
      } else {
        return element.textContent?.trim() || '';
      }
    }

    // Jika tidak ditemukan, coba cari semua elemen dengan selector tersebut
    const elements = doc.querySelectorAll(actualSelector);
    if (elements.length > 0) {
      if (elements.length === 1) {
        return elements[0].textContent?.trim() || '';
      } else {
        return Array.from(elements)
          .map((el) => el.textContent?.trim())
          .filter(Boolean);
      }
    }

    return null;
  } catch (error) {
    console.error(`Error extracting data with selector ${selector}:`, error);
    return null;
  }
}

export default function Home() {
  const [url, setUrl] = createSignal('');
  const [resultType, setResultType] = createSignal<'xlsx' | 'json'>('json');
  const [includeAssets, setIncludeAssets] = createSignal<AssetType[]>([]);
  const [isLoading, setIsLoading] = createSignal(false);
  const [xlsxFields, setXlsxFields] = createSignal<XlsxField[]>([
    { title: '', field: '' },
  ]);
  const [jsonFormat, setJsonFormat] = createSignal(
    JSON.stringify(
      {
        title: 'title',
        headings: 'heading',
        paragraphs: 'paragraph',
        links: 'links',
        images: 'images',
        mainContent: 'content',
      },
      null,
      2
    )
  );

  // Fungsi untuk validasi format JSON
  const isValidJSON = (str: string): boolean => {
    try {
      JSON.parse(str);
      return true;
    } catch {
      return false;
    }
  };

  const toggleAsset = (asset: AssetType) => {
    setIncludeAssets((prev) =>
      prev.includes(asset) ? prev.filter((a) => a !== asset) : [...prev, asset]
    );
  };

  const addXlsxField = () => {
    setXlsxFields((prev) => [...prev, { title: '', field: '' }]);
  };

  const removeXlsxField = (index: number) => {
    setXlsxFields((prev) => prev.filter((_, i) => i !== index));
  };

  const updateXlsxField = (
    index: number,
    field: keyof XlsxField,
    value: string
  ) => {
    setXlsxFields((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  };

  // Fungsi untuk mendownload file
  const downloadFile = (
    content: BlobPart,
    filename: string,
    mimeType: string
  ) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Fungsi untuk generate data JSON dari hasil scraping
  const generateJSONData = async (url: string): Promise<string> => {
    // Ambil HTML dari URL
    const html = await getHTML(url);
    if (!html) {
      throw new Error('Gagal mengambil HTML dari URL yang diberikan');
    }

    // Parse HTML dan ekstrak data berdasarkan format JSON
    const scrapedData = parseHTML(html, jsonFormat());
    if (!scrapedData) {
      throw new Error('Gagal memproses HTML atau format JSON tidak valid');
    }

    // Tambahkan metadata
    const result = {
      metadata: {
        url: url,
        scrapedAt: new Date().toISOString(),
        source: 'SKREB Web Scraper',
      },
      data: scrapedData,
    };

    return JSON.stringify(result, null, 2);
  };

  // Fungsi simulasi scraping untuk XLSX (tetap seperti sebelumnya)
  const generateXLSXData = () => {
    const data = [
      { title: 'Example Title 1', field: 'Example Data 1' },
      { title: 'Example Title 2', field: 'Example Data 2' },
      { title: 'Example Title 3', field: 'Example Data 3' },
    ];

    const csvContent =
      xlsxFields()
        .map((field) => field.title || 'Untitled')
        .join(',') +
      '\n' +
      data
        .map((row) =>
          xlsxFields()
            .map((field) => row[field.field as keyof typeof row] || '')
            .join(',')
        )
        .join('\n');

    return csvContent;
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();

    // Validasi format JSON
    if (resultType() === 'json' && !isValidJSON(jsonFormat())) {
      alert('Format JSON tidak valid. Silakan periksa kembali.');
      return;
    }

    setIsLoading(true);

    try {
      let fileContent: BlobPart;
      let filename: string;
      let mimeType: string;

      if (resultType() === 'xlsx') {
        // Untuk XLSX, tetap menggunakan simulasi
        fileContent = generateXLSXData();
        filename = `scraped-data-${Date.now()}.csv`;
        mimeType = 'text/csv';
      } else {
        // Untuk JSON, lakukan scraping sebenarnya
        const jsonData = await generateJSONData(url());
        fileContent = jsonData;
        filename = `scraped-data-${Date.now()}.json`;
        mimeType = 'application/json';
      }

      // Download file
      downloadFile(fileContent, filename, mimeType);
      alert('Scraping completed! File downloaded automatically.');
    } catch (error) {
      console.error('Scraping error:', error);
      alert('Error occurred during scraping: ' + (error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const assetOptions: { key: AssetType; label: string }[] = [
    { key: 'image', label: 'Images' },
    { key: 'music', label: 'Music' },
    { key: 'video', label: 'Videos' },
  ];

  return (
    <main class='min-h-screen bg-gradient-to-br from-gray-900 to-blue-900 text-white'>
      <div class='container mx-auto px-4 py-8 max-w-4xl'>
        <div class='text-center mb-12'>
          <h1 class='text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-cyan-400 mb-4'>
            SKREB
          </h1>
          <p class='text-gray-300 text-lg'>Powerful Web Scraping Tool</p>
        </div>

        <form
          onSubmit={handleSubmit}
          class='bg-gray-800 rounded-2xl p-8 shadow-2xl border border-blue-800/50'>
          <div class='mb-8'>
            <label class='block text-sm font-medium text-gray-300 mb-3'>
              Website URL
            </label>
            <input
              type='url'
              value={url()}
              onInput={(e) => setUrl(e.currentTarget.value)}
              placeholder='https://example.com'
              required
              class='w-full px-4 py-3 bg-gray-700 border border-blue-600/50 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all duration-200'
            />
          </div>

          <div class='mb-8'>
            <label class='block text-sm font-medium text-gray-300 mb-3'>
              Result Format
            </label>
            <div class='flex gap-4'>
              <label class='flex items-center'>
                <input
                  type='radio'
                  value='xlsx'
                  checked={resultType() === 'xlsx'}
                  onChange={() => setResultType('xlsx')}
                  class='mr-2 text-blue-500 focus:ring-blue-500'
                />
                <span class='text-gray-300'>XLSX</span>
              </label>
              <label class='flex items-center'>
                <input
                  type='radio'
                  value='json'
                  checked={resultType() === 'json'}
                  onChange={() => setResultType('json')}
                  class='mr-2 text-blue-500 focus:ring-blue-500'
                />
                <span class='text-gray-300'>JSON</span>
              </label>
            </div>
          </div>

          <Show when={resultType() === 'xlsx'}>
            <div class='mb-8'>
              <div class='flex justify-between items-center mb-4'>
                <label class='block text-sm font-medium text-gray-300'>
                  XLSX Columns
                </label>
                <button
                  type='button'
                  onClick={addXlsxField}
                  class='px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors duration-200 text-sm font-medium'>
                  Add Column
                </button>
              </div>

              <For each={xlsxFields()}>
                {(field, index) => (
                  <div class='flex gap-4 mb-3 items-center'>
                    <input
                      type='text'
                      placeholder='Column Title'
                      value={field.title}
                      onInput={(e) =>
                        updateXlsxField(index(), 'title', e.currentTarget.value)
                      }
                      class='flex-1 px-3 py-2 bg-gray-700 border border-blue-600/50 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none'
                    />
                    <input
                      type='text'
                      placeholder='Data Field'
                      value={field.field}
                      onInput={(e) =>
                        updateXlsxField(index(), 'field', e.currentTarget.value)
                      }
                      class='flex-1 px-3 py-2 bg-gray-700 border border-blue-600/50 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none'
                    />
                    <Show when={xlsxFields().length > 1}>
                      <button
                        type='button'
                        onClick={() => removeXlsxField(index())}
                        class='px-3 py-2 bg-red-600 hover:bg-red-700 rounded-lg transition-colors duration-200'>
                        ✕
                      </button>
                    </Show>
                  </div>
                )}
              </For>
            </div>
          </Show>

          <Show when={resultType() === 'json'}>
            <div class='mb-8'>
              <div class='flex justify-between items-center mb-3'>
                <label class='block text-sm font-medium text-gray-300'>
                  JSON Format Template
                </label>
                <div class='text-sm text-gray-400'>
                  {isValidJSON(jsonFormat()) ? (
                    <span class='text-green-400'>✓ Valid JSON</span>
                  ) : (
                    <span class='text-red-400'>✗ Invalid JSON</span>
                  )}
                </div>
              </div>
              <textarea
                value={jsonFormat()}
                onInput={(e) => setJsonFormat(e.currentTarget.value)}
                rows={8}
                class='w-full px-4 py-3 bg-gray-700 border border-blue-600/50 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none font-mono text-sm resize-none'
                placeholder='{
  "title": "title",
  "content": "myvariable"
}'
              />
              <p class='text-sm text-gray-400 mt-2'>
                Gunakan variabel seperti "title", "heading", "paragraph",
                "links", "images" atau CSS selector langsung seperti
                ".class-name", "#id", "tag"
              </p>
            </div>
          </Show>

          <div class='mb-8'>
            <label class='block text-sm font-medium text-gray-300 mb-3'>
              Include Assets
            </label>
            <div class='flex flex-wrap gap-4'>
              <For each={assetOptions}>
                {(asset) => (
                  <label class='flex items-center'>
                    <input
                      type='checkbox'
                      checked={includeAssets().includes(asset.key)}
                      onChange={() => toggleAsset(asset.key)}
                      class='mr-2 text-blue-500 focus:ring-blue-500 rounded'
                    />
                    <span class='text-gray-300'>{asset.label}</span>
                  </label>
                )}
              </For>
            </div>
          </div>

          <button
            type='submit'
            disabled={isLoading()}
            class='w-full py-4 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 disabled:from-gray-600 disabled:to-gray-600 rounded-xl font-bold text-lg transition-all duration-300 transform hover:scale-[1.02] disabled:scale-100 disabled:cursor-not-allowed relative overflow-hidden'>
            <Show
              when={!isLoading()}
              fallback={
                <div class='flex items-center justify-center'>
                  <div class='animate-spin rounded-full h-6 w-6 border-b-2 border-white mr-3'></div>
                  Scraping in Progress...
                </div>
              }>
              Start Scraping
            </Show>

            <Show when={isLoading()}>
              <div class='absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -skew-x-12 animate-shimmer'></div>
            </Show>
          </button>
        </form>

        <div class='text-center mt-8 text-gray-400 text-sm'>
          <p>Skreb &copy; 2024 - Professional Web Scraping Solution</p>
        </div>
      </div>

      <style>
        {`
          @keyframes shimmer {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(100%); }
          }
          .animate-shimmer {
            animation: shimmer 2s infinite;
          }
        `}
      </style>
    </main>
  );
}
