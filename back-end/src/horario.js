// Horário em que a loja aceita pedidos. É o SERVIDOR que decide (a hora do celular do cliente não vale).
// Todos os dias das 17h15 às 22h, menos quarta-feira (fechado). Hora de Sobral (America/Fortaleza).
// Fase de testes: true = aceita pedidos a qualquer hora. Para voltar ao horário normal, troque para false
// aqui e nos dois loja.ts (cardapio/src/data e landing-page/src/data).
const SEMPRE_ABERTA = true

const HORARIO = {
    abre: 17 * 60 + 15, // minutos desde 00h
    fecha: 22 * 60,
    diaFechado: 3 // 0 = domingo … 3 = quarta
}

const DIAS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

// Dia da semana e minutos do dia no horário de Sobral, qualquer que seja o fuso do servidor (o Vercel usa UTC)
function agoraEmSobral(data = new Date()) {
    const partes = Object.fromEntries(
        new Intl.DateTimeFormat('en-US', { timeZone: 'America/Fortaleza', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
            .formatToParts(data)
            .map((p) => [p.type, p.value])
    )
    return { dia: DIAS[partes.weekday], minutos: Number(partes.hour) * 60 + Number(partes.minute) }
}

function lojaAberta(data = new Date()) {
    if (SEMPRE_ABERTA) return true
    // Só no computador, para testar fora do horário: PEDIDOS_FORA_DO_HORARIO=permitir no .env (em produção é ignorado)
    if (process.env.NODE_ENV !== 'production' && process.env.PEDIDOS_FORA_DO_HORARIO === 'permitir') return true
    const { dia, minutos } = agoraEmSobral(data)
    return dia !== HORARIO.diaFechado && minutos >= HORARIO.abre && minutos < HORARIO.fecha
}

module.exports = { HORARIO, lojaAberta, agoraEmSobral }
