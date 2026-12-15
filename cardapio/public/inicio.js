// Roda antes do site: liga as fontes do Google sem travar a página e, só no site publicado,
// carrega o Vercel Web Analytics (sem cookies). Fica num arquivo (e não dentro do HTML)
// porque a política de segurança (CSP) do site não deixa rodar script escrito direto no HTML.
;(function () {
  var fontes = document.getElementById('fontes')
  if (fontes) {
    if (fontes.sheet) fontes.media = 'all'
    else fontes.addEventListener('load', function () { fontes.media = 'all' })
  }
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments) }
  if (!/^(localhost|127\.|192\.168\.|\[::1\])/.test(location.hostname)) {
    var s = document.createElement('script')
    s.defer = true
    s.src = '/_vercel/insights/script.js'
    document.head.appendChild(s)
  }
})()
