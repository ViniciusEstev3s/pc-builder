import assert from 'node:assert/strict';

const email = 'perfil@example.test';

export async function validarPerfil(navegador, url, ok, erros) {
  const contexto = await navegador.newContext({ viewport: { width: 1366, height: 860 }, timezoneId: 'America/Sao_Paulo' });

  try {
    const pagina = await contexto.newPage();
    pagina.setDefaultTimeout(12_000);
    pagina.on('pageerror', (erro) => erros.push('PERFIL ' + erro.message));
    pagina.on('console', (mensagem) => {
      if (mensagem.type() === 'error') erros.push('PERFIL ' + mensagem.text());
    });
    await pagina.addInitScript(() => {
      window.google = {
        accounts: {
          oauth2: {
            initTokenClient: ({ scope, callback }) => ({
              requestAccessToken: () => callback({
                access_token: scope.includes('gmail.send') ? 'token-de-envio' : 'token-de-sessao',
              }),
            }),
            revoke: (token, callback) => callback(),
          },
        },
      };
    });

    let contaAutorizada = email;
    await pagina.route('https://www.googleapis.com/oauth2/v3/userinfo', (rota) =>
      rota.fulfill({ json: {
        email: contaAutorizada,
        name: 'Ana Maria Costa',
        given_name: 'Ana Maria',
        family_name: 'Costa',
      } }),
    );

    const envios = [];
    await pagina.route('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', (rota) => {
      envios.push(rota.request().postDataJSON());
      return rota.fulfill({ json: { id: `mensagem-${envios.length}` } });
    });

    await pagina.goto(url);
    await pagina.evaluate((endereco) => {
      localStorage.setItem('konoha_google_client_id', 'teste.apps.googleusercontent.com');
      localStorage.setItem(`konoha_quiz_v2_${endereco}`, JSON.stringify({
        totalXp: 650,
        kcoins: 22,
        temas: { 'componentes-basicos': { melhorPatente: 'OURO' }, 'maratona': { melhorPatente: 'HOKAGE' } },
        conquistasJogo: { 'tecnico_iniciante': '2026-10-02', 'chakra-phase-1': '2026-10-02' },
      }));
    }, email);
    const entrar = pagina.getByRole('button', { name: 'Entrar com Google' });
    const abrir = pagina.getByRole('button', { name: 'Abrir menu do perfil' });
    await entrar.click();
    await abrir.click();

    const menu = pagina.getByRole('dialog', { name: 'Menu do perfil' });
    const abas = menu.getByRole('tab');
    const painelDados = menu.getByRole('tabpanel', { name: 'Aba do Perfil' });
    await painelDados.waitFor();
    assert.deepEqual(await abas.allTextContents(), ['Aba do Perfil', 'Conquistas', 'Configurações', 'Histórico de e-mails enviados']);
    assert.deepEqual(await menu.locator('.display').first().locator('..').locator('p').allTextContents(), ['Ana Maria Costa', email]);
    assert.equal(await painelDados.getByLabel('Nome', { exact: true }).inputValue(), 'Ana Maria');
    assert.equal(await painelDados.getByLabel('Sobrenome').inputValue(), 'Costa');
    assert.equal(await painelDados.getByLabel('E-mail', { exact: true }).inputValue(), email);
    assert.equal(await painelDados.getByLabel('E-mail', { exact: true }).isEditable(), false);
    ok(true, 'perfil: resumo Google e quatro abas no ícone do canto');

    const nome = painelDados.getByLabel('Nome', { exact: true });
    const telefone = painelDados.getByLabel('Número de telefone');
    const salvar = painelDados.getByRole('button', { name: 'Salvar alterações' });
    await nome.fill('Ana');
    await telefone.fill('1234');
    await salvar.click();
    await painelDados.getByRole('alert').waitFor();
    await telefone.fill('11912345678');
    await salvar.click();
    await painelDados.getByText('Alterações salvas.').waitFor();
    assert.equal(await telefone.inputValue(), '•••• ••••');
    await menu.getByRole('tab', { name: 'Configurações' }).click();
    await menu.getByLabel('Ocultar telefone na aba Perfil').uncheck();
    await menu.getByLabel('Áudio dos jogos').uncheck();
    await menu.getByLabel('Reduzir animações').check();
    await menu.getByLabel('Avisos de conquistas e progresso').uncheck();
    await pagina.locator('html[data-reduzir-animacoes]').waitFor({ state: 'attached' });
    assert.equal(await pagina.evaluate(() => localStorage.getItem('konoha_quiz_som_ativo')), '0');
    const download = pagina.waitForEvent('download');
    await menu.getByRole('button', { name: 'Exportar preferências' }).click();
    assert.equal((await download).suggestedFilename(), 'konoha-preferencias.json');
    await menu.getByRole('tab', { name: 'Aba do Perfil' }).click();
    assert.equal(await telefone.inputValue(), '(11) 91234-5678');
    await telefone.fill('');
    await salvar.click();
    await painelDados.getByText('Alterações salvas.').waitFor();
    await pagina.keyboard.press('Escape');
    assert.equal(await abrir.evaluate((botao) => botao === document.activeElement), true);

    await pagina.reload();
    await abrir.click();
    await painelDados.waitFor();
    assert.equal(await nome.inputValue(), 'Ana');
    assert.equal(await telefone.inputValue(), '');
    assert.equal(await menu.locator('.display').first().textContent(), 'Ana Maria Costa');
    ok(true, 'perfil: telefone opcional validado, edição e configurações persistem');

    const abaConquistas = menu.getByRole('tab', { name: 'Conquistas' });
    await menu.getByRole('tab', { name: 'Aba do Perfil' }).focus();
    await pagina.keyboard.press('ArrowRight');
    assert.equal(await abaConquistas.getAttribute('aria-selected'), 'true');
    assert.equal(await abaConquistas.evaluate((botao) => botao === document.activeElement), true);
    await menu.getByText('1 de 12 módulos do Quiz Ninja concluídos · 8%', { exact: true }).waitFor();
    await menu.getByText('Concluído · Chūnin', { exact: true }).waitFor();
    await menu.getByText('Operação Gabinete', { exact: false }).first().click();
    const trofeu = menu.getByRole('heading', { name: 'Técnico Iniciante' }).locator('../..');
    await trofeu.getByText('Desbloqueado', { exact: true }).waitFor();
    const bloqueado = menu.getByRole('heading', { name: 'Mestre da Oficina' }).locator('../..');
    await bloqueado.getByText('Bloqueado', { exact: true }).waitFor();
    await menu.getByText('Mini-game Circuit', { exact: false }).first().click();
    await menu.getByRole('heading', { name: 'Mestre da Tabela-Verdade' }).locator('../..').getByText('Desbloqueado', { exact: true }).waitFor();
    ok(true, 'perfil: troféus e módulos usam o progresso existente, inclusive registros anteriores');

    const historico = menu.getByRole('tab', { name: 'Histórico de e-mails enviados' });
    await historico.click();
    await menu.getByText('Ainda não há registros de e-mails enviados.').waitFor();
    await pagina.keyboard.press('Escape');

    await pagina.goto(url + '#montar');
    for (let i = 0; i < 8; i++) {
      await pagina.locator('section[aria-labelledby="titulo-etapa"] button.btn-primario:not([disabled])').first().click();
    }
    await pagina.locator('aside button:has-text("Ver resultado")').click();
    await pagina.getByRole('button', { name: 'Enviar resumo por e-mail' }).click();
    const confirmar = pagina.getByRole('button', { name: 'Autorizar e enviar' });
    contaAutorizada = 'outra@example.test';
    await confirmar.click();
    await pagina.getByText('Autorize o Gmail com a mesma conta Google conectada ao Konoha Hardware.').waitFor();
    assert.equal(envios.length, 0);

    contaAutorizada = email;
    await confirmar.click();
    await pagina.getByText('Resumo enviado pelo Gmail.').waitFor();
    const mensagem = Buffer.from(envios[0].raw, 'base64url').toString();
    const blocos = mensagem.split('\r\n\r\n');
    const cabecalhos = blocos[0];
    assert.ok(cabecalhos.includes(`To: ${email}`));
    assert.ok(mensagem.includes('Content-Type: application/pdf'));
    const parteTextoB64 = blocos[2]?.split('\r\n--')[0] ?? '';
    assert.ok(Buffer.from(parteTextoB64, 'base64').toString().includes('Total à vista:'));
    await pagina.evaluate((endereco) => {
      const chave = `konoha_envio_v1_${encodeURIComponent(endereco)}:`;
      localStorage.setItem(chave + 'envio-antigo', '2026-10-02T12:00:00.000Z');
    }, email);
    await abrir.click();
    await historico.click();
    const lista = menu.getByRole('tabpanel', { name: 'Histórico de e-mails enviados' }).getByRole('listitem');
    await lista.first().waitFor();
    assert.equal(await lista.count(), 2);
    const datas = await lista.locator('time').evaluateAll((itens) => itens.map((item) => item.dateTime));
    assert.ok(Date.parse(datas[0]) > Date.parse(datas[1]));
    assert.match(await lista.first().innerText(), /^Envio 2\s+\d{2}\/\d{2}\/\d{4},?\s+\d{2}:\d{2}$/);
    await pagina.keyboard.press('Escape');
    ok(true, 'perfil: Gmail simulado, autorização da conta conferida e envios ordenados por data');

    for (const [width, height] of [[1024, 600], [768, 1024], [390, 844], [320, 568], [667, 375]]) {
      await pagina.setViewportSize({ width, height });
      await abrir.click();
      for (let i = 0; i < 4; i++) {
        await abas.nth(i).click();
        assert.equal(await menu.getByRole('tabpanel').isVisible(), true);
        const caixa = await menu.boundingBox();
        assert.ok(caixa && caixa.x >= 0 && caixa.y >= 0 && caixa.x + caixa.width <= width && caixa.y + caixa.height <= height);
        assert.equal(await menu.evaluate((elemento) => elemento.scrollWidth > elemento.clientWidth), false);
      }
      await pagina.keyboard.press('Escape');
    }
    ok(true, 'perfil: quatro abas acessíveis em notebook, tablet e celular, inclusive paisagem');

    const segundaAba = await contexto.newPage();
    await segundaAba.goto(url);
    await segundaAba.getByRole('button', { name: 'Abrir menu do perfil' }).waitFor();
    await abrir.click();
    await menu.getByRole('tab', { name: 'Configurações' }).click();
    await menu.getByRole('button', { name: 'Sair da conta' }).click();
    await entrar.waitFor();
    await segundaAba.getByRole('button', { name: 'Entrar com Google' }).waitFor();
    await segundaAba.reload();
    await segundaAba.getByRole('button', { name: 'Entrar com Google' }).waitFor();
    ok(true, 'perfil: logout encerra a sessão nas abas do navegador');
  } finally {
    await contexto.close();
  }
}
