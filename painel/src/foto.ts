// Reduz a foto no navegador antes de enviar: foto de celular (3–8 MB) vira ~150 kb.
// Lado maior até 1200 px, em WEBP (ou JPG, se o navegador não souber gerar WEBP).

const LADO_MAX = 1200
const QUALIDADE = 0.85

export async function prepararFoto(arquivo: File): Promise<Blob> {
  if (!arquivo.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem (JPG, PNG ou WEBP).')
  if (arquivo.size > 20 * 1024 * 1024) throw new Error('Foto muito grande (máximo 20 MB).')

  const imagem = await createImageBitmap(arquivo).catch(() => {
    throw new Error('Não foi possível abrir essa imagem. Tente outra foto.')
  })
  const escala = Math.min(1, LADO_MAX / Math.max(imagem.width, imagem.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(imagem.width * escala)
  canvas.height = Math.round(imagem.height * escala)
  canvas.getContext('2d')!.drawImage(imagem, 0, 0, canvas.width, canvas.height)
  imagem.close()

  const gerar = (tipo: string) => new Promise<Blob | null>((ok) => canvas.toBlob(ok, tipo, QUALIDADE))
  const webp = await gerar('image/webp')
  if (webp?.type === 'image/webp') return webp
  const jpg = await gerar('image/jpeg')
  if (!jpg) throw new Error('Não foi possível preparar a foto.')
  return jpg
}
