import qrcode from 'qrcode-generator'

// QR Code em SVG (desenhado aqui no navegador, sem mandar o link para nenhum serviço de fora)
export function qrSvg(texto: string) {
  const qr = qrcode(0, 'M')
  qr.addData(texto)
  qr.make()
  return qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true })
}
