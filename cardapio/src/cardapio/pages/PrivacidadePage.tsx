import { useState } from 'react'
import { LOJA, whatsappComTexto } from '../../data/loja'
import { Topo } from '../components/Topo'
import { esquecerDadosDoAparelho, temDadosNoAparelho } from '../pedidos'
import { usePagina } from '../../ui'

// Quantos dias os dados pessoais ficam guardados (o mesmo valor do servidor: RETENCAO_DIAS)
const RETENCAO_DIAS = 90
const ATUALIZADA_EM = 'dezembro de 2026'

// /privacidade: política de privacidade (LGPD, Lei 13.709/2018), em linguagem simples.
export default function PrivacidadePage() {
  usePagina('Política de privacidade · Macaco Grelhado', 'Como o Macaco Grelhado usa e protege seus dados pessoais (LGPD).')
  const [temDados, setTemDados] = useState(temDadosNoAparelho)

  const apagarDoAparelho = () => {
    esquecerDadosDoAparelho()
    setTemDados(false)
  }

  return (
    <>
      <Topo titulo="Privacidade" voltarPara="/cardapio" subtitulo={`Atualizada em ${ATUALIZADA_EM}`} />
      <main className="conteudo privacidade">
        <p className="privacidade-intro">
          Para preparar e entregar o seu pedido, a <b>{LOJA.nome}</b> precisa de alguns dados seus.
          Aqui explicamos, sem juridiquês, o que pedimos, para quê, por quanto tempo e como você apaga.
        </p>

        <section className="bloco">
          <h3>📋 O que pedimos</h3>
          <ul>
            <li><b>Nome e telefone/WhatsApp</b>: para saber de quem é o pedido e falar com você se precisar.</li>
            <li><b>Endereço, bairro e ponto de referência</b>: só nas entregas, para o entregador chegar.</li>
            <li><b>Forma de pagamento e troco</b>: para levar a maquininha ou o troco certo.</li>
            <li><b>Observações dos itens</b> (ex.: “sem cebola”).</li>
          </ul>
          <p>Não pedimos CPF, e-mail, data de nascimento nem dados de cartão. O pagamento é feito na entrega ou por Pix.</p>
        </section>

        <section className="bloco">
          <h3>🎯 Para que usamos</h3>
          <p>
            Só para preparar, entregar e tirar dúvidas sobre o seu pedido (LGPD, art. 7º, V: execução do pedido que você fez).
            Não vendemos seus dados, não mandamos propaganda e não usamos para outro fim.
          </p>
        </section>

        <section className="bloco">
          <h3>👀 Quem vê</h3>
          <ul>
            <li>A equipe da loja (atendentes e gerente), cada um com login próprio. Fica registrado quem mexeu em cada pedido.</li>
            <li>O resumo de vendas do gerente mostra só o primeiro nome e os valores, sem telefone nem endereço.</li>
            <li>
              Serviços que mantêm o site no ar (hospedagem e banco de dados). Quando você busca a rua, o texto digitado vai
              para o ViaCEP e o OpenStreetMap, que apenas devolvem os nomes das ruas de Sobral.
            </li>
          </ul>
        </section>

        <section className="bloco">
          <h3>⏳ Por quanto tempo</h3>
          <p>
            Depois de <b>{RETENCAO_DIAS} dias</b>, o sistema apaga sozinho o nome, o telefone, o endereço e as observações do pedido.
            Ficam só os itens e os valores, sem saber de quem foram, para a loja contar as vendas.
          </p>
        </section>

        <section className="bloco">
          <h3>📱 Neste aparelho</h3>
          <p>
            Para você não precisar digitar tudo de novo, o site guarda no seu navegador o carrinho e, se você deixar marcado,
            seu nome, telefone e endereço. Isso fica só neste aparelho; a loja não tem acesso.
          </p>
          {temDados ? (
            <button type="button" className="btn btn-ghost largo" onClick={apagarDoAparelho}>
              🧹 Apagar meus dados deste aparelho
            </button>
          ) : (
            <p className="privacidade-ok">✓ Nenhum dado seu está salvo neste aparelho.</p>
          )}
        </section>

        <section className="bloco">
          <h3>✋ Seus direitos</h3>
          <p>
            Você pode pedir para ver, corrigir ou apagar seus dados a qualquer momento (LGPD, art. 18). O jeito mais rápido:
          </p>
          <ul>
            <li>
              Abra o link de acompanhamento do seu pedido (o mesmo que aparece depois de pedir) e toque em
              <b> “Apagar meus dados”</b>. Isso apaga os dados de todos os seus pedidos já entregues.
            </li>
            <li>Ou chame a loja no WhatsApp e peça. Respondemos em até 15 dias.</li>
          </ul>
          <a
            className="btn btn-primary largo"
            href={whatsappComTexto('Olá! Quero falar sobre os meus dados pessoais (LGPD).')}
            target="_blank"
            rel="noopener"
          >
            💬 Falar com a loja sobre meus dados
          </a>
        </section>

        <section className="bloco">
          <h3>🏪 Responsável</h3>
          <p>
            {LOJA.nome} · {LOJA.endereco}.<br />
            Encarregado(a) pelos dados: <b>[nome a definir com a loja]</b>, pelo WhatsApp da loja.
          </p>
        </section>
      </main>
    </>
  )
}
