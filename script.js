/* ==========================================================================
   javascript.js - Lógica de Cadastro, Validação e Consulta de CNPJ
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  // Referências aos elementos do DOM
  const form = document.getElementById("cnpjForm");
  const inputs = {
    cnpj: document.getElementById("cnpj"),
    nomeEmpresa: document.getElementById("nomeEmpresa"),
    nomeDono: document.getElementById("nomeDono"),
    nomeFundador: document.getElementById("nomeFundador"),
    telefone: document.getElementById("telefone"),
    email: document.getElementById("email"),
    cep: document.getElementById("cep"),
    cidade: document.getElementById("cidade"),
    estado: document.getElementById("estado"),
    endereco: document.getElementById("endereco"),
  };

  const cnpjHint = document.getElementById("cnpjHint");
  const STORAGE_KEY = "cadastro_empresas_cnpj_v1";
  let empresas = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

  // ========================================================================
  // 1. Notificação Toast
  // ========================================================================
  function showToast(msg, type = "info") {
    const toast = document.getElementById("toast");
    toast.textContent = msg;
    toast.style.borderLeftColor =
      type === "error"
        ? "var(--danger)"
        : type === "success"
        ? "var(--success)"
        : "var(--primary)";
    toast.classList.add("show");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove("show"), 3200);
  }

  // ========================================================================
  // 2. Máscaras de Formatação (CNPJ, CEP e Telefone)
  // ========================================================================
  function maskCnpj(value) {
    return value
      .replace(/\D/g, "")
      .slice(0, 14)
      .replace(/^(\d{2})(\d)/, "$1.$2")
      .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1/$2")
      .replace(/(\d{4})(\d)/, "$1-$2");
  }

  function maskCep(value) {
    return value
      .replace(/\D/g, "")
      .slice(0, 8)
      .replace(/^(\d{5})(\d)/, "$1-$2");
  }

  function maskPhone(value) {
    const digits = value.replace(/\D/g, "").slice(0, 11);
    if (digits.length <= 10) {
      return digits
        .replace(/^(\d{2})(\d)/, "($1) $2")
        .replace(/(\d{4})(\d)/, "$1-$2");
    }
    return digits
      .replace(/^(\d{2})(\d)/, "($1) $2")
      .replace(/(\d{5})(\d)/, "$1-$2");
  }

  // ========================================================================
  // 3. Validação Matemática Oficial do CNPJ (Módulo 11)
  // ========================================================================
  function validarCnpj(cnpj) {
    const numeros = cnpj.replace(/\D/g, "");
    if (numeros.length !== 14 || /^(\d)\1+$/.test(numeros)) return false;

    const calcularDigito = (base, pesos) => {
      let soma = 0;
      for (let i = 0; i < pesos.length; i++) {
        soma += parseInt(base[i], 10) * pesos[i];
      }
      const resto = soma % 11;
      return resto < 2 ? 0 : 11 - resto;
    };

    const digito1 = calcularDigito(numeros, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
    const digito2 = calcularDigito(numeros, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);

    return (
      digito1 === parseInt(numeros[12], 10) &&
      digito2 === parseInt(numeros[13], 10)
    );
  }

  // ========================================================================
  // 4. Atualização em Tempo Real do Cartão CNPJ (Preview)
  // ========================================================================
  function atualizarPreview() {
    document.getElementById("prevCnpj").textContent =
      inputs.cnpj.value || "00.000.000/0000-00";
    document.getElementById("prevNomeEmpresa").textContent =
      inputs.nomeEmpresa.value || "---";
    document.getElementById("prevDono").textContent =
      inputs.nomeDono.value || "---";
    document.getElementById("prevFundador").textContent =
      inputs.nomeFundador.value || "---";
    document.getElementById("prevEndereco").textContent =
      inputs.endereco.value || "---";
    document.getElementById("prevCep").textContent =
      inputs.cep.value || "00000-000";
    document.getElementById("prevCidadeUf").textContent = `${
      inputs.cidade.value || "---"
    } / ${inputs.estado.value || "--"}`;
    document.getElementById("prevTelefone").textContent =
      inputs.telefone.value || "---";
    document.getElementById("prevEmail").textContent =
      inputs.email.value || "---";
  }

  // Eventos nos inputs
  inputs.cnpj.addEventListener("input", (e) => {
    e.target.value = maskCnpj(e.target.value);
    const raw = e.target.value.replace(/\D/g, "");

    if (raw.length === 0) {
      e.target.classList.remove("valid", "invalid");
      cnpjHint.textContent = "Digite os 14 números do CNPJ";
      cnpjHint.className = "hint";
    } else if (raw.length < 14) {
      e.target.classList.remove("valid", "invalid");
      cnpjHint.textContent = `Faltam ${14 - raw.length} dígitos...`;
      cnpjHint.className = "hint";
    } else if (validarCnpj(raw)) {
      e.target.classList.add("valid");
      e.target.classList.remove("invalid");
      cnpjHint.textContent = "✓ CNPJ matematicamente válido";
      cnpjHint.className = "hint ok";
    } else {
      e.target.classList.add("invalid");
      e.target.classList.remove("valid");
      cnpjHint.textContent = "✕ Dígitos verificadores inválidos";
      cnpjHint.className = "hint err";
    }
    atualizarPreview();
  });

  inputs.cep.addEventListener("input", (e) => {
    e.target.value = maskCep(e.target.value);
    atualizarPreview();
  });

  inputs.telefone.addEventListener("input", (e) => {
    e.target.value = maskPhone(e.target.value);
    atualizarPreview();
  });

  Object.values(inputs).forEach((el) => {
    el.addEventListener("input", atualizarPreview);
    el.addEventListener("change", atualizarPreview);
  });

  // ========================================================================
  // 5. Consulta Automática de CNPJ (BrasilAPI) e CEP (ViaCEP)
  // ========================================================================
  document.getElementById("btnBuscarCnpj").addEventListener("click", async () => {
    const cnpjLimpo = inputs.cnpj.value.replace(/\D/g, "");
    if (!validarCnpj(cnpjLimpo)) {
      showToast("Informe um CNPJ válido com 14 dígitos antes de buscar.", "error");
      inputs.cnpj.focus();
      return;
    }

    const btn = document.getElementById("btnBuscarCnpj");
    btn.disabled = true;
    btn.textContent = "Buscando...";

    try {
      const response = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpjLimpo}`);
      if (!response.ok) throw new Error("CNPJ não encontrado na base pública.");
      const data = await response.json();

      inputs.nomeEmpresa.value = data.razao_social || data.nome_fantasia || "";
      inputs.cep.value = maskCep(data.cep || "");
      inputs.cidade.value = data.municipio || "";
      inputs.estado.value = data.uf || "";
      inputs.endereco.value = [
        data.descricao_tipo_de_logradouro,
        data.logradouro,
        data.numero ? `, ${data.numero}` : "",
        data.bairro ? ` - ${data.bairro}` : "",
      ]
        .filter(Boolean)
        .join(" ")
        .replace(/\s+,/g, ",");

      if (data.ddd_telefone_1) {
        inputs.telefone.value = maskPhone(data.ddd_telefone_1);
      }
      if (data.email) {
        inputs.email.value = data.email.toLowerCase();
      }
      if (Array.isArray(data.qsa) && data.qsa.length > 0) {
        const socio = data.qsa[0].nome_socio || "";
        inputs.nomeDono.value = socio;
        if (!inputs.nomeFundador.value) inputs.nomeFundador.value = socio;
      }

      atualizarPreview();
      showToast("Dados preenchidos com sucesso via Receita Federal!", "success");
    } catch (err) {
      showToast(err.message || "Erro ao consultar CNPJ.", "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Buscar";
    }
  });

  document.getElementById("btnBuscarCep").addEventListener("click", async () => {
    const cepLimpo = inputs.cep.value.replace(/\D/g, "");
    if (cepLimpo.length !== 8) {
      showToast("Digite um CEP válido com 8 dígitos.", "error");
      return;
    }

    try {
      const response = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);
      const data = await response.json();
      if (data.erro) throw new Error("CEP não encontrado.");

      inputs.cidade.value = data.localidade || "";
      inputs.estado.value = data.uf || "";
      inputs.endereco.value = `${data.logradouro || ""}${
        data.bairro ? " - " + data.bairro : ""
      }`;
      atualizarPreview();
      showToast("Endereço localizado pelo CEP!", "success");
    } catch (err) {
      showToast(err.message || "Erro ao buscar CEP.", "error");
    }
  });

  // ========================================================================
  // 6. Preencher Exemplo, Copiar Ficha e Limpar Formulário
  // ========================================================================
  document.getElementById("btnExemplo").addEventListener("click", () => {
    inputs.cnpj.value = "00.000.000/0001-91";
    inputs.cnpj.dispatchEvent(new Event("input"));
    inputs.nomeEmpresa.value = "Banco do Brasil S.A.";
    inputs.nomeDono.value = "Tarciana Paula Gomes Medeiros";
    inputs.nomeFundador.value = "Dom João VI";
    inputs.telefone.value = "(61) 3493-9002";
    inputs.email.value = "atendimento@bb.com.br";
    inputs.cep.value = "70040-912";
    inputs.cidade.value = "Brasília";
    inputs.estado.value = "DF";
    inputs.endereco.value = "SAUN Quadra 5, Lote B, Edifício Banco do Brasil - Asa Norte";
    atualizarPreview();
    showToast("Exemplo preenchido! Clique em 'Buscar' para testar consulta real.", "info");
  });

  document.getElementById("btnCopiar").addEventListener("click", () => {
    const texto = [
      `=== FICHA CADASTRAL PESSOA JURÍDICA ===`,
      `Empresa: ${inputs.nomeEmpresa.value}`,
      `CNPJ: ${inputs.cnpj.value}`,
      `Dono / Sócio-Admin: ${inputs.nomeDono.value}`,
      `Fundador: ${inputs.nomeFundador.value}`,
      `Telefone: ${inputs.telefone.value}`,
      `E-mail: ${inputs.email.value}`,
      `Endereço: ${inputs.endereco.value}`,
      `Cidade/UF: ${inputs.cidade.value} - ${inputs.estado.value}`,
      `CEP: ${inputs.cep.value}`,
    ].join("\n");

    navigator.clipboard.writeText(texto);
    showToast("Ficha copiada para a área de transferência!", "success");
  });

  document.getElementById("btnLimpar").addEventListener("click", () => {
    form.reset();
    inputs.cnpj.classList.remove("valid", "invalid");
    cnpjHint.textContent = "Digite os 14 números do CNPJ";
    cnpjHint.className = "hint";
    atualizarPreview();
  });

  // ========================================================================
  // 7. Persistência Local (localStorage) e Tabela de Registros
  // ========================================================================
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validarCnpj(inputs.cnpj.value)) {
      showToast("Corrija o número do CNPJ antes de salvar.", "error");
      inputs.cnpj.focus();
      return;
    }
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const registro = {
      id: Date.now(),
      cnpj: inputs.cnpj.value,
      nomeEmpresa: inputs.nomeEmpresa.value.trim(),
      nomeDono: inputs.nomeDono.value.trim(),
      nomeFundador: inputs.nomeFundador.value.trim(),
      telefone: inputs.telefone.value.trim(),
      email: inputs.email.value.trim(),
      cep: inputs.cep.value.trim(),
      cidade: inputs.cidade.value.trim(),
      estado: inputs.estado.value,
      endereco: inputs.endereco.value.trim(),
    };

    const idxExistente = empresas.findIndex((item) => item.cnpj === registro.cnpj);
    if (idxExistente >= 0) {
      empresas[idxExistente] = registro;
      showToast("Cadastro existente atualizado!", "success");
    } else {
      empresas.unshift(registro);
      showToast("Empresa salva com sucesso!", "success");
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(empresas));
    renderTabela();
  });

  function renderTabela(filtro = "") {
    const tbody = document.getElementById("tabelaEmpresas");
    const termo = filtro.toLowerCase();
    const filtradas = empresas.filter(
      (emp) =>
        emp.nomeEmpresa.toLowerCase().includes(termo) ||
        emp.cnpj.includes(termo) ||
        emp.nomeDono.toLowerCase().includes(termo) ||
        emp.nomeFundador.toLowerCase().includes(termo)
    );

    document.getElementById("totalRegistros").textContent = empresas.length;

    if (filtradas.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--muted);">Nenhum registro encontrado.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtradas
      .map(
        (emp) => `
        <tr>
          <td><strong>${emp.cnpj}</strong></td>
          <td>${emp.nomeEmpresa}</td>
          <td>
            <div><strong>Dono:</strong> ${emp.nomeDono}</div>
            <div style="font-size:0.8rem;color:var(--muted);"><strong>Fundador:</strong> ${emp.nomeFundador}</div>
          </td>
          <td>
            <div>${emp.telefone}</div>
            <div style="font-size:0.8rem;color:var(--muted);">${emp.email}</div>
          </td>
          <td>${emp.cidade}/${emp.estado}<br><small style="color:var(--muted);">${emp.cep}</small></td>
          <td>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn-secondary" style="padding:5px 9px;font-size:0.78rem;" onclick="carregarRegistro(${emp.id})">Editar</button>
              <button type="button" class="btn-danger" onclick="excluirRegistro(${emp.id})">Excluir</button>
            </div>
          </td>
        </tr>
      `
      )
      .join("");
  }

  window.carregarRegistro = (id) => {
    const emp = empresas.find((e) => e.id === id);
    if (!emp) return;
    Object.keys(inputs).forEach((key) => {
      inputs[key].value = emp[key] || "";
    });
    inputs.cnpj.dispatchEvent(new Event("input"));
    atualizarPreview();
    window.scrollTo({ top: 0, behavior: "smooth" });
    showToast("Dados carregados no formulário.", "info");
  };

  window.excluirRegistro = (id) => {
    empresas = empresas.filter((e) => e.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(empresas));
    renderTabela(document.getElementById("filtroBusca").value);
    showToast("Registro removido.", "info");
  };

  document.getElementById("filtroBusca").addEventListener("input", (e) => {
    renderTabela(e.target.value);
  });

  // ========================================================================
  // 8. Exportação de Dados (JSON e CSV)
  // ========================================================================
  function downloadFile(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  document.getElementById("btnExportJson").addEventListener("click", () => {
    if (!empresas.length) return showToast("Não há registros para exportar.", "error");
    downloadFile(JSON.stringify(empresas, null, 2), "empresas_cnpj.json", "application/json");
  });

  document.getElementById("btnExportCsv").addEventListener("click", () => {
    if (!empresas.length) return showToast("Não há registros para exportar.", "error");
    const headers = [
      "CNPJ",
      "Empresa",
      "Dono",
      "Fundador",
      "Telefone",
      "Email",
      "CEP",
      "Cidade",
      "Estado",
      "Endereco",
    ];
    const rows = empresas.map((e) =>
      [
        e.cnpj,
        e.nomeEmpresa,
        e.nomeDono,
        e.nomeFundador,
        e.telefone,
        e.email,
        e.cep,
        e.cidade,
        e.estado,
        e.endereco,
      ]
        .map((v) => `"${String(v || "").replace(/"/g, '""')}"`)
        .join(";")
    );
    downloadFile(
      "\uFEFF" + [headers.join(";"), ...rows].join("\n"),
      "empresas_cnpj.csv",
      "text/csv;charset=utf-8;"
    );
  });

  // Inicialização
  renderTabela();
  atualizarPreview();
});