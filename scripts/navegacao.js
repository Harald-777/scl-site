(() => {
  "use strict";

  const capitulos = [...document.querySelectorAll(".CapituloConstituicao")];
  const linksCapitulos = [...document.querySelectorAll(".MenuCapitulos a")];
  const formularioPesquisa = document.querySelector(".PesquisaArtigos");
  const campoPesquisa = document.querySelector("#campoPesquisa");

  if (!capitulos.length || !linksCapitulos.length) return;

  const normalizarTexto = (texto) => texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/\s+/g, " ")
    .trim();

  const contemFraseInteira = (texto, frase) => {
    let inicio = 0;
    let posicao = texto.indexOf(frase, inicio);
    while (posicao !== -1) {
      const proximo = texto[posicao + frase.length] || "";
      if (!/[a-z0-9]/i.test(proximo)) return true;
      inicio = posicao + 1;
      posicao = texto.indexOf(frase, inicio);
    }
    return false;
  };

  const marcarCapitulo = (idCapitulo) => {
    linksCapitulos.forEach((link) => {
      const selecionado = link.hash === `#${idCapitulo}`;
      if (selecionado) {
        link.classList.add("CapituloSelecionado");
        link.setAttribute("aria-current", "location");
      } else {
        link.classList.remove("CapituloSelecionado");
        link.removeAttribute("aria-current");
      }
    });
  };

  const linkIndice = document.createElement("a");
  linkIndice.className = "VoltarIndice";
  linkIndice.href = "#tituloNavegacao";
  linkIndice.textContent = "Voltar ao índice dos capítulos";

  capitulos.forEach((capitulo, posicao) => {
    if (!capitulo.id) capitulo.id = `capitulo-${posicao + 1}`;
    const titulo = capitulo.querySelector("h2");
    if (titulo && !titulo.querySelector(".VoltarIndice")) {
      const voltar = linkIndice.cloneNode(true);
      voltar.setAttribute("aria-label", `Voltar ao índice após ${titulo.textContent.trim()}`);
      titulo.insertAdjacentElement("afterend", voltar);
    }
  });

  const atualizarPeloHash = () => {
    const capitulo = capitulos.find((item) => `#${item.id}` === window.location.hash);
    if (capitulo) marcarCapitulo(capitulo.id);
  };

  linksCapitulos.forEach((link) => {
    link.addEventListener("click", () => marcarCapitulo(link.hash.slice(1)));
  });
  window.addEventListener("hashchange", atualizarPeloHash);
  atualizarPeloHash();

  if ("IntersectionObserver" in window) {
    const observadorCapitulos = new IntersectionObserver((entradas) => {
      const visiveis = entradas
        .filter((entrada) => entrada.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visiveis.length) marcarCapitulo(visiveis[0].target.id);
    }, { rootMargin: "-12% 0px -72% 0px", threshold: 0 });

    capitulos.forEach((capitulo) => observadorCapitulos.observe(capitulo));
  }

  if (!formularioPesquisa || !campoPesquisa) return;

  const statusPesquisa = document.createElement("div");
  statusPesquisa.className = "AjudaPesquisa";
  statusPesquisa.id = "statusPesquisa";
  statusPesquisa.setAttribute("role", "status");
  statusPesquisa.setAttribute("aria-live", "polite");
  formularioPesquisa.insertAdjacentElement("afterend", statusPesquisa);

  const obterNumeroArtigo = (item) => {
    const titulo = item.querySelector("article h4")?.textContent || item.textContent;
    return titulo.match(/\bArt(?:igo|\.)\s*(\d+[º°o]?)/i)?.[1] || "";
  };

  const obterMapaTexto = (texto) => {
    let normalizado = "";
    const posicoesOriginais = [];

    for (let posicao = 0; posicao < texto.length;) {
      const caractere = String.fromCodePoint(texto.codePointAt(posicao));
      const tamanhoCaractere = caractere.length;

      if (/\s/u.test(caractere)) {
        if (normalizado && !normalizado.endsWith(" ")) {
          normalizado += " ";
          posicoesOriginais.push(posicao);
        }
      } else {
        const convertido = caractere
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLocaleLowerCase("pt-BR");
        for (let indice = 0; indice < convertido.length; indice++) {
          normalizado += convertido[indice];
          posicoesOriginais.push(posicao);
        }
      }

      posicao += tamanhoCaractere;
    }

    return { normalizado: normalizado.trim(), posicoesOriginais };
  };

  const removerDestaques = (artigo) => {
    artigo.querySelectorAll(".TrechoEncontrado").forEach((destaque) => {
      destaque.replaceWith(document.createTextNode(destaque.textContent));
    });
    artigo.normalize();
  };

  const destacarTexto = (elemento, busca) => {
    const arvore = document.createTreeWalker(elemento, NodeFilter.SHOW_TEXT);
    const nosTexto = [];
    while (arvore.nextNode()) nosTexto.push(arvore.currentNode);

    nosTexto.forEach((noTexto) => {
      const texto = noTexto.nodeValue;
      const mapa = obterMapaTexto(texto);
      const trechos = [];
      let posicaoBusca = mapa.normalizado.indexOf(busca);

      while (posicaoBusca !== -1) {
        const inicio = mapa.posicoesOriginais[posicaoBusca];
        const fimDaBusca = posicaoBusca + busca.length - 1;
        const inicioUltimoCaractere = mapa.posicoesOriginais[fimDaBusca];
        if (inicio !== undefined && inicioUltimoCaractere !== undefined) {
          const ultimoCaractere = String.fromCodePoint(texto.codePointAt(inicioUltimoCaractere));
          trechos.push([inicio, inicioUltimoCaractere + ultimoCaractere.length]);
        }
        posicaoBusca = mapa.normalizado.indexOf(busca, posicaoBusca + busca.length);
      }

      trechos.reverse().forEach(([inicio, fim]) => {
        const textoSelecionado = noTexto.splitText(inicio);
        textoSelecionado.splitText(fim - inicio);
        const destaque = document.createElement("mark");
        destaque.className = "TrechoEncontrado";
        textoSelecionado.parentNode.replaceChild(destaque, textoSelecionado);
        destaque.appendChild(textoSelecionado);
      });
    });
  };

  const restaurarConstituicao = () => {
    capitulos.forEach((capitulo) => {
      capitulo.hidden = false;
      removerDestaques(capitulo.querySelector("h2"));
      capitulo.querySelectorAll(".ListaArtigos").forEach((lista) => {
        lista.hidden = false;
        [...lista.children].forEach((item) => {
          item.hidden = false;
          const artigo = item.querySelector("article") || item;
          removerDestaques(artigo);
        });
      });
      capitulo.querySelectorAll(":scope > h3").forEach((secao) => { secao.hidden = false; });

      const link = linksCapitulos.find((item) => item.hash === `#${capitulo.id}`);
      if (link?.parentElement) link.parentElement.hidden = false;
    });
    statusPesquisa.textContent = "";
  };

  const aplicarPesquisa = () => {
    const consultaOriginal = campoPesquisa.value.trim();
    const busca = normalizarTexto(consultaOriginal);
    if (!busca) {
      restaurarConstituicao();
      return;
    }

    const numeroPesquisado = busca.match(/^(?:art(?:igo|\.)\s*)?(\d+[º°o]?)$/i)?.[1];
    const numeroNormalizado = numeroPesquisado?.replace(/[º°o]/gi, "");
    const buscaDestaque = numeroNormalizado || busca;
    let totalArtigos = 0;
    let totalCapitulos = 0;

    capitulos.forEach((capitulo) => {
      let artigosNoCapitulo = 0;
      const tituloCapitulo = capitulo.querySelector("h2");
      removerDestaques(tituloCapitulo);
      const correspondeTitulo = contemFraseInteira(normalizarTexto(tituloCapitulo?.textContent || ""), busca);
      if (correspondeTitulo) {
        totalCapitulos++;
        destacarTexto(tituloCapitulo, busca);
      }
      const listas = [...capitulo.querySelectorAll(".ListaArtigos")];

      listas.forEach((lista) => {
        [...lista.children].forEach((item) => {
          const artigo = item.querySelector("article") || item;
          removerDestaques(artigo);

          const numero = obterNumeroArtigo(item).replace(/[º°o]/gi, "");
          const textoArtigo = normalizarTexto(artigo.innerText || artigo.textContent);
          const corresponde = numeroNormalizado
            ? numero === numeroNormalizado
            : textoArtigo.includes(busca);

          item.hidden = !corresponde;
          if (corresponde) {
            artigosNoCapitulo++;
            totalArtigos++;
            destacarTexto(artigo, buscaDestaque);
          }
        });
        lista.hidden = ![...lista.children].some((item) => !item.hidden);
      });

      capitulo.querySelectorAll(":scope > h3").forEach((secao) => {
        const listaSecao = secao.nextElementSibling;
        secao.hidden = !listaSecao || listaSecao.hidden;
      });

      capitulo.hidden = artigosNoCapitulo === 0 && !correspondeTitulo;
      const link = linksCapitulos.find((item) => item.hash === `#${capitulo.id}`);
      if (link?.parentElement) link.parentElement.hidden = capitulo.hidden;
    });

    if (totalArtigos) {
      statusPesquisa.textContent = `${totalArtigos} artigo${totalArtigos === 1 ? "" : "s"} encontrado${totalArtigos === 1 ? "" : "s"}.`;
    } else if (totalCapitulos) {
      statusPesquisa.textContent = `${totalCapitulos} capítulo${totalCapitulos === 1 ? "" : "s"} correspondente${totalCapitulos === 1 ? "" : "s"}.`;
    } else {
      statusPesquisa.textContent = "Nenhum resultado encontrado.";
    }
  };

  formularioPesquisa.addEventListener("submit", (evento) => {
    evento.preventDefault();
    aplicarPesquisa();
  });
  campoPesquisa.addEventListener("input", aplicarPesquisa);
})();
