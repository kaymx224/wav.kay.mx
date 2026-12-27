# KayMX Beat Store

The catalogue is served at `/beats.html` on the existing Render site. There is no separate server or paid hosting service.

## Add, update or remove a beat

1. Open `Docs/beats-catalogue.js` on GitHub and select Edit. (The `main` branch automatically deploys to Render.)
2. Add an object inside `window.KAYMX_BEATS = [ ... ];` for each original beat you own or are authorised to sell. Keep the IDs unique. Use only real values; delete fields you don't need.

Example format (replace every value before publishing):

```js
window.KAYMX_BEATS = [
  {
    id: 'beat-001',
    title: 'Your Title',
    genre: 'Trap',
    bpm: 140,
    key: 'A minor',
    description: 'Describe its sound and mood.',
    date: '2026-12-27',
    currency: 'ZAR',
    preview: 'beat-previews/beat-001.mp3',
    cover: 'images/beat-001.webp',
    available: true,
    licenses: [
      {name: 'Basic lease', price: 250, terms: 'Replace with your actual licence terms.', checkoutUrl: ''},
      {name: 'Exclusive', price: 1500, terms: 'Replace with your actual exclusive terms.', checkoutUrl: ''}
    ]
  }
];
```

- Upload only short, authorised, preferably tagged preview MP3s under `Docs/beat-previews/` through GitHub. Any file in the public repository or publish folder is public: never upload a private WAV, stems, secret token or customer data there.
- Upload optional cover art under `Docs/Images/` (Render copies to `Docs/images/` during the build). Use `images/filename.webp` as the cover URL. A graphic fallback is shown when no cover is provided.
- Use a numeric price and currency code such as `ZAR`. Omit price for a request-quote option. Prices and names in the example are only examples, not approved pricing or licence terms.
- Provide your actual license terms. Use `available: false` to hide a sold/unavailable beat. Remove obsolete checkout links and keep the catalogue in sync with your payment provider.
- Commit to `main`. Render automatically updates the live page.

## Selling and fulfilment

Edit `Docs/store-config.js` to select `salesMode` (`dm`, `checkout`, or `both`) and set the artist Instagram/TikTok profile links.

For direct sales, customers select a licence, copy their request, and DM you; confirm the price, licence and availability before arranging payment. Send the purchased file privately only after confirmed payment. No transactions are processed by this website.

For automatic checkout, create your own hosted checkout / product in the payment or beat marketplace account you control, then supply its actual HTTPS checkout URL in the appropriate `checkoutUrl` field. Hosted checkout is external; configure payment verification, delivery and licensing with your provider. Do not embed API secrets or payment credentials into the static website. The page never takes card details and cannot verify purchases or serve protected downloads by itself.

## Links

Instagram and TikTok are set in `Docs/store-config.js`. The homepage Link section and purchase enquiry dialog share those values.
