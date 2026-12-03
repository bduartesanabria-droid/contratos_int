import { ethers } from 'ethers';

const ABIS = {
  ColdChain: [
    'function laboratory() view returns (address)',
    'function transporter() view returns (address)',
    'function hospital() view returns (address)',
    'function lots(uint256) view returns (address laboratory, uint8 status, int256 temperatureCelsius, uint256 readingCount)',
    'function nonceUsed(uint256,uint256) view returns (bool)',
    'function createLot(uint256)',
    'function recordReading(uint256,int256,uint256,bytes)',
    'function deliver(uint256)',
    'event LotCreated(uint256 indexed lotId, address transporter, address hospital)',
    'event TemperatureRecorded(uint256 indexed lotId, int256 temperatureCelsius, uint256 nonce, address signer)',
    'event TemperatureAlert(uint256 indexed lotId, int256 temperatureCelsius, uint256 nonce)',
    'event LotDelivered(uint256 indexed lotId, address hospital)',
    'error InvalidAddress()',
    'error LotNotFound(uint256)',
    'error LotAlreadyExists(uint256)',
    'error OnlyLaboratory(address)',
    'error OnlyHospital(address)',
    'error InvalidSignature()',
    'error NonceAlreadyUsed(uint256)',
    'error InvalidLotState(uint8)',
    'error LotIsQuarantined(uint256)'
  ],
  HoneyLot: [
    'function cooperative() view returns (address)',
    'function laboratory() view returns (address)',
    'function buyer() view returns (address)',
    'function results(uint256) view returns (uint256 humidity, uint256 hmf, int256 deltaCarbon, bool approved, bytes32 reportId, bool exists)',
    'function issueResult(uint256,uint256,uint256,int256,bytes32,uint256,bytes)',
    'function certificate(uint256) view returns (bool approved, bytes32 reportId)',
    'function viewResult(uint256) view returns (uint256 humidity, uint256 hmf, int256 deltaCarbon, bool approved, bytes32 reportId, bool exists)',
    'event TestResultIssued(uint256 indexed lotId, bool approved, address laboratory)',
    'event CertificateIssued(uint256 indexed lotId, bool approved, bytes32 reportId)',
    'error InvalidAddress()',
    'error OnlyLaboratory(address)',
    'error ResultAlreadyExists(uint256)',
    'error NonceAlreadyUsed(uint256)',
    'error InvalidSignature()',
    'error LotNotFound(uint256)'
  ],
  CommunityVote: [
    'function organizer() view returns (address)',
    'function censusRoot() view returns (bytes32)',
    'function processId() view returns (uint256)',
    'function closed() view returns (bool)',
    'function totalVotes() view returns (uint256)',
    'function usedNullifier(bytes32) view returns (bool)',
    'function nullifierFor(address) view returns (bytes32)',
    'function candidateCount() view returns (uint256)',
    'function candidatesAt(uint256) view returns (string)',
    'function getCandidates() view returns (string[])',
    'function results() view returns (uint256[])',
    'function castVote(uint256,bytes32[],uint256,bytes)',
    'function close()',
    'event CandidatesRegistered(string[] candidates)',
    'event VoteCounted(uint256 indexed processId, uint256 option)',
    'event ProcessClosed(uint256 indexed processId)',
    'error OnlyOrganizer(address)',
    'error WrongProcess(uint256,uint256)',
    'error ProcessIsClosed(uint256)',
    'error VoteAlreadyCast(bytes32)',
    'error OutsideCensus()',
    'error InvalidSignature()',
    'error InvalidOption(uint256)',
    'error InvalidCandidates()'
  ],
  AgroPay: [
    'function buyer() view returns (address)',
    'function oracle() view returns (address)',
    'function auditor() view returns (address)',
    'function availableGuarantee() view returns (uint256)',
    'function lotAuthorized(uint256) view returns (bool)',
    'function pendingBalance(address) view returns (uint256)',
    'function depositGuarantee() payable',
    'function authorizePayment(uint256,address,uint256)',
    'function recordRejection(uint256,bytes32)',
    'function withdraw()',
    'function auditReport(uint256) view returns (bool paid,uint256 guarantee)',
    'event GuaranteeDeposited(address indexed depositor,uint256 amount)',
    'event PaymentAuthorized(uint256 indexed lotId,address indexed producer,uint256 amount)',
    'event ReportRejected(uint256 indexed lotId,bytes32 reason)',
    'event PaymentWithdrawn(address indexed producer,uint256 amount)',
    'error InvalidAddress()',
    'error InvalidAmount()',
    'error OnlyBuyer(address)',
    'error OnlyOracle(address)',
    'error LotAlreadyAuthorized(uint256)',
    'error InsufficientFunds(uint256,uint256)',
    'error NoPendingBalance()',
    'error TransferFailed()',
    'error ReentrantCall()'
  ],
  GovTrust: [
    'function entity() view returns (address)',
    'function contractor() view returns (address)',
    'function supervisor() view returns (address)',
    'function availableGuarantee() view returns (uint256)',
    'function milestones(uint256) view returns (uint256 amount,uint256 deadline,bool approved,bool paid,bool refunded,bool exists)',
    'function depositGuarantee() payable',
    'function createMilestone(uint256,uint256,uint256)',
    'function approveMilestone(uint256)',
    'function payMilestone(uint256)',
    'function refundMilestone(uint256)',
    'function viewMilestone(uint256) view returns (uint256 amount,uint256 deadline,bool approved,bool paid,bool refunded)',
    'event GuaranteeDeposited(address indexed depositor,uint256 amount)',
    'event MilestoneCreated(uint256 indexed milestoneId,uint256 amount,uint256 deadline)',
    'event MilestoneApproved(uint256 indexed milestoneId,address supervisor)',
    'event MilestonePaid(uint256 indexed milestoneId,address contractor,uint256 amount)',
    'event MilestoneRefunded(uint256 indexed milestoneId,address entity,uint256 amount)',
    'error InvalidAddress()',
    'error InvalidAmount()',
    'error InvalidDeadline()',
    'error OnlyEntity(address)',
    'error OnlySupervisor(address)',
    'error OnlyContractor(address)',
    'error MilestoneNotFound(uint256)',
    'error MilestoneAlreadyExists(uint256)',
    'error MilestoneAlreadyApproved(uint256)',
    'error MilestoneNotApproved(uint256)',
    'error MilestoneClosed(uint256)',
    'error DeadlineNotReached(uint256)',
    'error InsufficientFunds(uint256,uint256)',
    'error TransferFailed()',
    'error ReentrantCall()'
  ]
};

const CASES = {
  cold: {
    name: 'Cadena de frío',
    subtitle: 'LECTURAS FIRMADAS · CUARENTENA · ENTREGA',
    description: 'El laboratorio firma cada lectura. Una lectura fuera de 2–8 °C pone el lote en cuarentena y el hospital no puede entregarlo.',
    contract: 'ColdChain'
  },
  honey: {
    name: 'Miel',
    subtitle: 'DICTAMEN FIRMADO · CERTIFICADO',
    description: 'La cooperativa despliega, el laboratorio firma un dictamen único por lote y el comprador consulta el resultado sin ver el informe completo.',
    contract: 'HoneyLot'
  },
  vote: {
    name: 'Votación',
    subtitle: 'CENSO MERKLE · NULLIFIER · VOTO ÚNICO',
    description: 'El censo se fija al desplegar. Firma, prueba Merkle y nullifier verifican el voto único; aunque el evento no incluya la dirección, la transacción puede vincularse a una billetera.',
    contract: 'CommunityVote'
  },
  agro: {
    name: 'AgroPay',
    subtitle: 'GARANTÍA · AUTORIZACIÓN DEL ORÁCULO · RETIRO',
    description: 'El comprador deposita una garantía común; el oráculo reserva pagos por lote y el productor retira su saldo pendiente.',
    contract: 'AgroPay'
  },
  gov: {
    name: 'GovTrust',
    subtitle: 'GARANTÍA · APROBACIÓN · VENCIMIENTO',
    description: 'La entidad reserva fondos para hitos. El supervisor aprueba el avance; si el plazo vence sin aprobación, la entidad puede reembolsarse.',
    contract: 'GovTrust'
  }
};

const ROLE_PRESETS = {
  cold: [
    { label: 'Laboratorio', role: 'Crea lotes y firma lecturas', accountIndex: 0 },
    { label: 'Transportista', role: 'Relé de lecturas', accountIndex: 1 },
    { label: 'Hospital', role: 'Entrega solo lotes seguros', accountIndex: 2 },
    { label: 'Sombra', role: 'Cuenta no autorizada', accountIndex: 19 }
  ],
  honey: [
    { label: 'Cooperativa', role: 'Despliega el contrato', accountIndex: 0 },
    { label: 'Laboratorio', role: 'Firma dictámenes', accountIndex: 1 },
    { label: 'Comprador', role: 'Consulta certificados', accountIndex: 2 },
    { label: 'Sombra', role: 'Cuenta no autorizada', accountIndex: 19 }
  ],
  vote: [
    { label: 'Organizador', role: 'Cierra el proceso', accountIndex: 0 },
    { label: 'Ana', role: 'Votante del censo', accountIndex: 1 },
    { label: 'Beto', role: 'Votante del censo', accountIndex: 2 },
    { label: 'Caro', role: 'Votante del censo', accountIndex: 3 },
    { label: 'Dani', role: 'Votante del censo', accountIndex: 4 },
    { label: 'Sombra', role: 'Fuera del censo', accountIndex: 19 }
  ],
  agro: [
    { label: 'Comprador', role: 'Deposita la garantía', accountIndex: 0 },
    { label: 'Oráculo', role: 'Autoriza pagos', accountIndex: 1 },
    { label: 'Productor', role: 'Retira pagos', accountIndex: 2 },
    { label: 'Auditor', role: 'Consulta el estado', accountIndex: 3 },
    { label: 'Sombra', role: 'Cuenta no autorizada', accountIndex: 19 }
  ],
  gov: [
    { label: 'Entidad', role: 'Deposita y reembolsa', accountIndex: 0 },
    { label: 'Contratista', role: 'Cobra hitos aprobados', accountIndex: 1 },
    { label: 'Supervisor', role: 'Aprueba avances', accountIndex: 2 },
    { label: 'Sombra', role: 'Cuenta no autorizada', accountIndex: 19 }
  ]
};

const panel = document.querySelector('#contract-panel');
const walletSelect = document.querySelector('#wallet-select');
const connectionMessage = document.querySelector('#connection-message');
const networkState = document.querySelector('#network-state');
const searchInput = document.querySelector('#case-search');
const caseRows = [...document.querySelectorAll('.case-row')];
const emptyState = document.querySelector('#empty-state');
const resultsCount = document.querySelector('#results-count');

let provider;
let signer;
let accounts = [];
let selectedAccount;
let deployment;
let activeCase = 'cold';
let signerUpdate = Promise.resolve();

function shorten(address) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function accountOptions(selected) {
  const selectedAddress = selected || accounts[2] || accounts[0];
  return accounts.map((address, index) =>
    `<option value="${address}" ${address.toLowerCase() === selectedAddress?.toLowerCase() ? 'selected' : ''}>Cuenta ${index} · ${shorten(address)}</option>`
  ).join('');
}

function roleSwitcher(caseKey) {
  const buttons = ROLE_PRESETS[caseKey]
    .filter(({ accountIndex }) => accounts[accountIndex])
    .map(({ label, role, accountIndex }) => {
      const active = accounts[accountIndex].toLowerCase() === selectedAccount.toLowerCase();
      return `<button type="button" class="role-button${active ? ' is-active' : ''}" data-role-index="${accountIndex}" aria-pressed="${active}"><span>${label}</span><small>${role}</small><small>Cuenta ${accountIndex} · <span data-role-balance="${accountIndex}">…</span> ETH</small></button>`;
    })
    .join('');
  return `<div class="role-switcher"><div class="role-switcher-heading"><strong>Actores · selecciona una billetera</strong><span>Las transacciones usan la cuenta activa; algunos casos piden un firmante aparte</span></div><div class="role-switcher-buttons">${buttons}</div></div>`;
}

function updateRoleButtons() {
  panel.querySelectorAll('.role-button').forEach((button) => {
    const active = accounts[Number(button.dataset.roleIndex)]?.toLowerCase() === selectedAccount.toLowerCase();
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function renderPanel() {
  const info = CASES[activeCase];
  const panelContent = {
    cold: `
      ${roleSwitcher('cold')}
      <div class="panel-top"><div><p class="panel-kicker">${info.subtitle}</p><h3>${info.name}</h3><p class="panel-description">${info.description}</p></div><span class="contract-address">${shorten(deployment.contracts.ColdChain)}</span></div>
      <div class="contract-summary" id="cold-status">Leyendo el lote…</div>
      <div class="action-columns">
        <form class="action-form compact-form" id="cold-create-form">
          <h4>1 · Crear lote</h4>
          <label class="field"><span>ID numérico</span><input name="lotId" type="number" min="1" step="1" value="1" required></label>
          <button class="primary-button" type="submit">Crear como laboratorio</button>
        </form>
        <form class="action-form compact-form" id="cold-reading-form">
          <h4>2 · Firmar y registrar lectura</h4>
          <label class="field"><span>ID del lote</span><input name="lotId" type="number" min="1" step="1" value="1" required></label>
          <div class="two-fields"><label class="field"><span>Temperatura</span><input name="temperature" type="number" min="-50" max="100" step="1" value="5" required></label><label class="field"><span>Nonce único</span><input name="nonce" type="number" min="1" step="1" value="1" required></label></div>
          <label class="field"><span>Cuenta que firma la lectura</span><select name="readingSigner" class="account-select">${accountOptions(deployment.roles.cold.laboratory)}</select></label>
          <button class="primary-button" type="submit">Firmar lectura</button>
          <p class="form-hint">El transportista puede transmitir una firma del laboratorio. Elige otra cuenta para probar una firma inválida.</p>
        </form>
        <form class="action-form compact-form" id="cold-deliver-form">
          <h4>3 · Entrega</h4>
          <label class="field"><span>ID del lote</span><input name="lotId" type="number" min="1" step="1" value="1" required></label>
          <button class="secondary-button" type="submit">Entregar como hospital</button>
        </form>
      </div>
      <div class="activity-block"><div class="activity-heading"><h4>Bitácora de lecturas</h4><span class="muted" id="cold-count"></span></div><div class="activity-list" id="cold-events"></div></div>
    `,
    honey: `
      ${roleSwitcher('honey')}
      <div class="panel-top"><div><p class="panel-kicker">${info.subtitle}</p><h3>${info.name}</h3><p class="panel-description">${info.description}</p></div><span class="contract-address">${shorten(deployment.contracts.HoneyLot)}</span></div>
      <div class="contract-summary" id="honey-status">Leyendo dictámenes…</div>
      <div class="action-columns">
        <form class="action-form compact-form" id="honey-issue-form">
          <h4>1 · Emitir dictamen firmado</h4>
          <label class="field"><span>ID numérico del lote</span><input name="lotId" type="number" min="1" step="1" value="1" required></label>
          <div class="two-fields"><label class="field"><span>Humedad (%)</span><input name="humidity" type="number" min="0" max="100" step="0.01" value="18" required></label><label class="field"><span>HMF (mg/kg)</span><input name="hmf" type="number" min="0" step="0.01" value="25" required></label></div>
          <label class="field"><span>Delta de carbono (‰)</span><input name="delta" type="number" step="0.1" value="-25" required></label>
          <label class="field"><span>ID del informe externo</span><input name="reportId" maxlength="120" value="informe-lote-1" required></label>
          <label class="field"><span>Nonce único</span><input name="nonce" type="number" min="1" step="1" value="1" required></label>
          <button class="primary-button" type="submit">Firmar y emitir dictamen</button>
          <p class="form-hint">Humedad ×100, HMF ×100, delta ×10. Un dictamen por lote.</p>
        </form>
        <div class="action-form compact-form">
          <h4>2 · Consultar como comprador</h4>
          <label class="field"><span>ID numérico del lote</span><input id="honey-query-id" type="number" min="1" step="1" value="1" required></label>
          <button class="secondary-button" id="honey-query-button" type="button">Ver dictamen y certificado</button>
          <div class="contract-summary" id="honey-query-result">El informe completo permanece fuera de la cadena.</div>
          <p class="form-hint">Solo se guarda on-chain el hash del informe, los valores y el veredicto.</p>
        </div>
      </div>
      <div class="activity-block"><div class="activity-heading"><h4>Dictámenes registrados</h4><span class="muted" id="honey-count"></span></div><div class="activity-list" id="honey-events"></div></div>
    `,
    vote: `
      ${roleSwitcher('vote')}
      <div class="panel-top"><div><p class="panel-kicker">${info.subtitle}</p><h3>${info.name}</h3><p class="panel-description">${info.description}</p></div><span class="contract-address">${shorten(deployment.contracts.CommunityVote)}</span></div>
      <div class="contract-summary" id="vote-status">Cargando censo y resultados…</div>
      <form class="action-form compact-form" id="vote-form">
        <h4>Selecciona un candidato</h4>
        <div class="candidate-list" id="vote-candidates"></div>
        <button class="primary-button" type="submit">Firmar y emitir voto</button>
        <p class="form-hint" id="vote-hint"></p>
      </form>
      <form class="action-form compact-form" id="vote-close-form">
        <h4>Administración del proceso</h4>
        <p class="form-hint">La raíz Merkle se crea con las cuentas 1–4 al desplegar. Cerrar el proceso es irreversible.</p>
        <button class="secondary-button" type="submit">Cerrar votación como organizador</button>
      </form>
    `,
    agro: `
      ${roleSwitcher('agro')}
      <div class="panel-top"><div><p class="panel-kicker">${info.subtitle}</p><h3>${info.name}</h3><p class="panel-description">${info.description}</p></div><span class="contract-address">${shorten(deployment.contracts.AgroPay)}</span></div>
      <div class="contract-summary" id="agro-status">Leyendo garantía y roles…</div>
      <div class="action-columns">
        <form class="action-form compact-form" id="agro-deposit-form">
          <h4>1 · Fondear garantía</h4>
          <label class="field"><span>Importe en ETH de prueba</span><input name="amount" type="number" min="0.001" step="0.001" value="1" required></label>
          <button class="primary-button" type="submit">Depositar como comprador</button>
        </form>
        <form class="action-form compact-form" id="agro-authorize-form">
          <h4>2 · Autorizar pago</h4>
          <label class="field"><span>ID numérico del lote</span><input name="lotId" type="number" min="1" step="1" value="1" required></label>
          <label class="field"><span>Productor de prueba</span><select name="producer" class="account-select"><option value="${deployment.roles.agro.producer}">Productor · Cuenta 2 · ${shorten(deployment.roles.agro.producer)}</option></select></label>
          <label class="field"><span>Importe en ETH</span><input name="amount" type="number" min="0.001" step="0.001" value="0.1" required></label>
          <button class="secondary-button" type="submit">Autorizar como oráculo</button>
        </form>
        <form class="action-form compact-form" id="agro-reject-form">
          <h4>Registrar dictamen rechazado</h4>
          <label class="field"><span>ID numérico del lote</span><input name="lotId" type="number" min="1" step="1" value="2" required></label>
          <label class="field"><span>Motivo</span><input name="reason" maxlength="120" value="Fuera de los umbrales del ejercicio" required></label>
          <button class="secondary-button" type="submit">Registrar como oráculo</button>
        </form>
        <form class="action-form compact-form" id="agro-withdraw-form">
          <h4>3 · Retirar saldo pendiente</h4>
          <p class="form-hint">El productor retira todo el saldo de pagos autorizados a su dirección.</p>
          <button class="primary-button" type="submit">Retirar como productor</button>
        </form>
      </div>
      <form class="action-form compact-form" id="agro-audit-form">
        <h4>4 · Consulta de auditoría</h4>
        <label class="field"><span>ID numérico del lote</span><input name="lotId" type="number" min="1" step="1" value="1" required></label>
        <button class="secondary-button" type="submit">Consultar como auditor</button>
      </form>
      <div class="activity-block"><div class="activity-heading"><h4>Bitácora AgroPay</h4></div><div class="activity-list" id="agro-events"></div></div>
    `,
    gov: `
      ${roleSwitcher('gov')}
      <div class="panel-top"><div><p class="panel-kicker">${info.subtitle}</p><h3>${info.name}</h3><p class="panel-description">${info.description}</p></div><span class="contract-address">${shorten(deployment.contracts.GovTrust)}</span></div>
      <div class="contract-summary" id="gov-status">Leyendo garantía y hitos…</div>
      <div class="action-columns">
        <form class="action-form compact-form" id="gov-deposit-form">
          <h4>1 · Fondear garantía</h4>
          <label class="field"><span>Importe en ETH de prueba</span><input name="amount" type="number" min="0.001" step="0.001" value="1" required></label>
          <button class="primary-button" type="submit">Depositar como entidad</button>
        </form>
        <form class="action-form compact-form" id="gov-create-form">
          <h4>2 · Crear y reservar un hito</h4>
          <label class="field"><span>ID numérico</span><input name="milestoneId" type="number" min="1" step="1" value="1" required></label>
          <label class="field"><span>Importe reservado (ETH)</span><input name="amount" type="number" min="0.001" step="0.001" value="0.1" required></label>
          <label class="field"><span>Plazo (días)</span><input name="days" type="number" min="1" step="1" value="1" required></label>
          <button class="primary-button" type="submit">Crear como entidad</button>
        </form>
        <form class="action-form compact-form" id="gov-approve-form">
          <h4>3 · Aprobar avance</h4>
          <label class="field"><span>ID del hito</span><input name="milestoneId" type="number" min="1" step="1" value="1" required></label>
          <button class="secondary-button" type="submit">Aprobar como supervisor</button>
        </form>
        <form class="action-form compact-form" id="gov-pay-form">
          <h4>4 · Cobrar hito aprobado</h4>
          <label class="field"><span>ID del hito</span><input name="milestoneId" type="number" min="1" step="1" value="1" required></label>
          <button class="primary-button" type="submit">Pagar como contratista</button>
        </form>
        <form class="action-form compact-form" id="gov-refund-form">
          <h4>Reembolsar al vencer</h4>
          <label class="field"><span>ID del hito</span><input name="milestoneId" type="number" min="1" step="1" value="2" required></label>
          <button class="secondary-button" type="submit">Reembolsar como entidad</button>
        </form>
        <form class="action-form compact-form" id="gov-time-form">
          <h4>Herramienta de prueba local</h4>
          <label class="field"><span>Avanzar tiempo (segundos)</span><input name="seconds" type="number" min="1" step="1" value="86401" required></label>
          <button class="secondary-button" type="submit">Simular vencimiento</button>
          <p class="form-hint">Solo modifica el reloj del nodo Hardhat local.</p>
        </form>
      </div>
      <div class="activity-block"><div class="activity-heading"><h4>Hitos registrados</h4></div><div class="activity-list" id="gov-events"></div></div>
    `
  };

  panel.innerHTML = `
    <div class="panel-content">${panelContent[activeCase]}
      <div class="tx-feedback" id="tx-feedback" role="status" aria-live="polite"></div>
    </div>
  `;
}

function getContract(name) {
  const address = deployment.contracts[name];
  if (!ethers.isAddress(address)) {
    throw new Error(`No hay una dirección válida desplegada para ${name}. Vuelve a desplegar los contratos.`);
  }
  return new ethers.Contract(address, ABIS[name], signer);
}

function errorMessage(error) {
  const rawData = error?.data || error?.info?.error?.data?.data || error?.info?.error?.data;
  if (typeof rawData === 'string' && rawData.startsWith('0x')) {
    for (const abi of Object.values(ABIS)) {
      try {
        const parsed = new ethers.Interface(abi).parseError(rawData);
        if (parsed) return `${parsed.name}${parsed.args.length ? ` (${parsed.args.map(String).join(', ')})` : ''}`;
      } catch {
        continue;
      }
    }
  }
  const message = error?.shortMessage || error?.reason || error?.message || 'Error desconocido';
  return message.replace(/^execution reverted:?\s*/i, '');
}

function setFeedback(kind, message, receipt) {
  const feedback = document.querySelector('#tx-feedback');
  if (!feedback) return;
  feedback.className = `tx-feedback is-${kind}`;
  feedback.replaceChildren();
  const text = document.createElement('span');
  text.textContent = message;
  feedback.append(text);
  if (receipt?.hash) {
    const meta = document.createElement('small');
    meta.textContent = `Tx ${shorten(receipt.hash)} · bloque ${receipt.blockNumber}`;
    feedback.append(meta);
  }
}

async function submitTransaction(description, operation) {
  const buttons = [...panel.querySelectorAll('button')];
  buttons.forEach((button) => { button.disabled = true; });
  setFeedback('pending', `${description}: esperando confirmación de Hardhat…`);
  try {
    const transaction = await operation();
    const receipt = await transaction.wait();
    if (receipt.status !== 1) throw new Error('La transacción fue minada, pero falló.');
    setFeedback('success', `${description}: transacción confirmada.`, receipt);
    try {
      await refreshPanel();
    } catch (error) {
      console.error('Transaction confirmed but contract state could not be refreshed', error);
      setFeedback('error', `La transacción se confirmó, pero falló la actualización: ${errorMessage(error)}`, receipt);
    }
    return true;
  } catch (error) {
    console.error(`${description} failed`, error);
    setFeedback('error', errorMessage(error));
    return false;
  } finally {
    buttons.forEach((button) => { button.disabled = false; });
  }
}

function activeCaseRoles() {
  return ROLE_PRESETS[activeCase].map((role) => role.accountIndex).filter((index) => accounts[index]);
}

async function refreshRoleBalances() {
  const indices = activeCaseRoles();
  const balances = await Promise.all(indices.map(async (index) => [
    index,
    ethers.formatEther(await provider.getBalance(accounts[index]))
  ]));
  for (const [index, balance] of balances) {
    const target = panel.querySelector(`[data-role-balance="${index}"]`);
    if (target) target.textContent = Number(balance).toFixed(2);
  }
}

function statusChip(label, type = 'neutral') {
  return `<span class="state-chip is-${type}">${escapeHtml(label)}</span>`;
}

function parseUnsigned(value, label) {
  const clean = String(value ?? '').trim();
  if (!/^\d+$/.test(clean) || BigInt(clean) === 0n) throw new Error(`${label}: ingresa un entero positivo.`);
  return BigInt(clean);
}

function parseNonnegative(value, label) {
  const clean = String(value ?? '').trim();
  if (!/^\d+$/.test(clean)) throw new Error(`${label}: ingresa un entero no negativo.`);
  return BigInt(clean);
}

function parseSigned(value, label) {
  const clean = String(value ?? '').trim();
  if (!/^-?\d+$/.test(clean)) throw new Error(`${label}: ingresa un número entero.`);
  return BigInt(clean);
}

function integerId(value, label) {
  return parseUnsigned(value, label);
}

function hashReportId(value) {
  const input = String(value).trim();
  if (!input) throw new Error('Escribe el identificador del informe.');
  return ethers.isHexString(input, 32) ? input : ethers.id(input);
}

function hashPair(first, second) {
  const [left, right] = first.toLowerCase() <= second.toLowerCase()
    ? [first, second]
    : [second, first];
  return ethers.keccak256(ethers.concat([left, right]));
}

function voterProof(address) {
  const voters = deployment.roles.vote.voters;
  const index = voters.findIndex((voter) => voter.toLowerCase() === address.toLowerCase());
  if (index < 0) return null;

  let level = voters.map((voter) => ethers.keccak256(
    ethers.solidityPacked(['address'], [voter])
  ));
  let position = index;
  const proof = [];
  while (level.length > 1) {
    const sibling = position % 2 === 0 ? position + 1 : position - 1;
    if (sibling < level.length) proof.push(level[sibling]);
    const next = [];
    for (let cursor = 0; cursor < level.length; cursor += 2) {
      next.push(cursor + 1 < level.length ? hashPair(level[cursor], level[cursor + 1]) : level[cursor]);
    }
    level = next;
    position = Math.floor(position / 2);
  }
  return proof;
}

async function signHash(hash, account = selectedAccount) {
  const accountSigner = account.toLowerCase() === selectedAccount.toLowerCase()
    ? signer
    : await provider.getSigner(account);
  return accountSigner.signMessage(ethers.getBytes(hash));
}

async function waitForSignerUpdate() {
  let pending;
  do {
    pending = signerUpdate;
    await pending;
  } while (pending !== signerUpdate);
}

async function refreshCold() {
  const contract = getContract('ColdChain');
  const lotIdInput = panel.querySelector('#cold-reading-form [name="lotId"]');
  const lotId = lotIdInput?.value || '1';
  const lot = await contract.lots(lotId);
  const status = document.querySelector('#cold-status');
  if (lot.laboratory === ethers.ZeroAddress) {
    status.innerHTML = `${statusChip('Lote no creado')}<span>ID ${escapeHtml(lotId)} · Créalo como laboratorio antes de registrar lecturas.</span>`;
  } else {
    const names = ['No existe', 'En tránsito', 'Cuarentena', 'Entregado'];
    const state = Number(lot.status);
    const type = state === 2 ? 'danger' : state === 3 ? 'neutral' : 'good';
    status.innerHTML = `${statusChip(names[state] || 'Desconocido', type)}<span><strong>Lote ${escapeHtml(lotId)}</strong> · Última temperatura: ${lot.readingCount ? `${lot.temperatureCelsius} °C` : 'sin lectura'} · ${lot.readingCount} lecturas</span>`;
  }

  const events = await contract.queryFilter(contract.filters.TemperatureRecorded(lotId), 0, 'latest');
  document.querySelector('#cold-count').textContent = `${events.length} ${events.length === 1 ? 'lectura' : 'lecturas'}`;
  document.querySelector('#cold-events').innerHTML = events.length
    ? events.slice(-8).reverse().map(({ args }) =>
      `<div class="activity-item"><span>${args.temperatureCelsius} °C</span><span class="muted">nonce ${args.nonce} · firmado por ${escapeHtml(shorten(args.signer))}</span></div>`
    ).join('')
    : '<p class="empty-activity">Las lecturas firmadas aparecerán aquí.</p>';
}

async function refreshHoney() {
  const contract = getContract('HoneyLot');
  const id = panel.querySelector('#honey-issue-form [name="lotId"]').value || '1';
  const record = await contract.results(id);
  const lab = await contract.laboratory();
  document.querySelector('#honey-status').innerHTML = record.exists
    ? `${statusChip(record.approved ? 'Dictamen aprobado · certificado emitido' : 'Dictamen rechazado · sin certificado', record.approved ? 'good' : 'danger')}<span>Lote ${escapeHtml(id)} · laboratorio ${escapeHtml(shorten(lab))}</span><span>Humedad ${(Number(record.humidity) / 100).toFixed(2)} % · HMF ${(Number(record.hmf) / 100).toFixed(2)} mg/kg · delta ${(Number(record.deltaCarbon) / 10).toFixed(1)} ‰</span>`
    : `${statusChip('Sin dictamen')}<span>Lote ${escapeHtml(id)} · laboratorio autorizado: ${escapeHtml(shorten(lab))}</span>`;
  const events = await contract.queryFilter(contract.filters.TestResultIssued(), 0, 'latest');
  document.querySelector('#honey-count').textContent = `${events.length} lotes`;
  document.querySelector('#honey-events').innerHTML = events.length
    ? events.slice(-8).reverse().map(({ args }) =>
      `<div class="activity-item"><span>Lote ${args.lotId}</span><span class="state-chip ${args.approved ? 'is-good' : 'is-danger'}">${args.approved ? 'Aprobado' : 'Rechazado'}</span><span class="muted">firmado por ${escapeHtml(shorten(args.laboratory))}</span></div>`
    ).join('')
    : '<p class="empty-activity">Aún no hay dictámenes emitidos.</p>';
}

async function refreshVote() {
  const contract = getContract('CommunityVote');
  const [candidates, counts, total, isClosed, processId] = await Promise.all([
    contract.getCandidates(),
    contract.results(),
    contract.totalVotes(),
    contract.closed(),
    contract.processId()
  ]);
  const proof = voterProof(selectedAccount);
  const nullifier = await contract.nullifierFor(selectedAccount);
  const alreadyVoted = await contract.usedNullifier(nullifier);
  const status = proof === null
    ? 'Fuera del censo'
    : alreadyVoted
      ? 'Voto ya emitido'
      : isClosed
        ? 'Proceso cerrado'
        : 'Votante habilitado';
  const kind = proof === null || isClosed ? 'neutral' : alreadyVoted ? 'danger' : 'good';
  document.querySelector('#vote-status').innerHTML =
    `${statusChip(status, kind)}<span>Proceso ${processId} · Cuenta ${escapeHtml(shorten(selectedAccount))} · Total: ${total} votos</span>${isClosed ? statusChip('Cerrado') : ''}`;
  document.querySelector('#vote-hint').textContent = proof === null
    ? 'Esta dirección no está en la raíz Merkle. Puedes enviar el intento para comprobar el rechazo del contrato.'
    : alreadyVoted
      ? 'El nullifier de esta cuenta ya fue consumido; un segundo voto será rechazado on-chain.'
      : 'Se firmará el proceso, la opción y la dirección del contrato. La prueba Merkle se genera localmente.';
  document.querySelector('#vote-candidates').innerHTML = candidates.map((candidate, index) => {
    const count = Number(counts[index]);
    const percentage = total > 0n ? (count / Number(total)) * 100 : 0;
    return `<label class="candidate-card"><input type="radio" name="option" value="${index}" ${index === 0 ? 'checked' : ''}><span class="candidate-card-main"><span class="candidate-index">${String(index).padStart(2, '0')}</span><span class="candidate-name"><strong>${escapeHtml(candidate)}</strong></span></span><span class="candidate-votes">${count} ${count === 1 ? 'voto' : 'votos'}</span><span class="candidate-track"><span style="width:${percentage}%"></span></span></label>`;
  }).join('');
}

async function refreshAgro() {
  const contract = getContract('AgroPay');
  const [available, pending, oracle] = await Promise.all([
    contract.availableGuarantee(),
    contract.pendingBalance(deployment.roles.agro.producer),
    contract.oracle()
  ]);
  document.querySelector('#agro-status').innerHTML =
    `${statusChip(`Garantía disponible: ${ethers.formatEther(available)} ETH`, 'good')}<span>Oráculo autorizado: ${escapeHtml(shorten(oracle))}</span><span>Saldo pendiente del productor: ${ethers.formatEther(pending)} ETH</span>`;
  const [authorizations, rejections, withdrawals] = await Promise.all([
    contract.queryFilter(contract.filters.PaymentAuthorized(), 0, 'latest'),
    contract.queryFilter(contract.filters.ReportRejected(), 0, 'latest'),
    contract.queryFilter(contract.filters.PaymentWithdrawn(), 0, 'latest')
  ]);
  const rows = [
    ...authorizations.map(({ args }) => ({ type: 'Autorizado', id: args.lotId, detail: `${ethers.formatEther(args.amount)} ETH · ${shorten(args.producer)}`, good: true })),
    ...rejections.map(({ args }) => ({ type: 'Rechazado', id: args.lotId, detail: `motivo ${shorten(args.reason)}`, good: false })),
    ...withdrawals.map(({ args }) => ({ type: 'Retirado', id: '—', detail: `${ethers.formatEther(args.amount)} ETH · ${shorten(args.producer)}`, good: true }))
  ];
  document.querySelector('#agro-events').innerHTML = rows.length
    ? rows.slice(-10).reverse().map((row) =>
      `<div class="activity-item"><span>${row.type} · ${escapeHtml(String(row.id))}</span><span class="state-chip ${row.good ? 'is-good' : 'is-danger'}">${escapeHtml(row.detail)}</span></div>`
    ).join('')
    : '<p class="empty-activity">Todavía no hay operaciones AgroPay.</p>';
}

function milestoneState(milestone, now) {
  if (milestone.paid) return ['Pagado', 'good'];
  if (milestone.refunded) return ['Reembolsado', 'danger'];
  if (milestone.approved) return ['Aprobado · listo para cobro', 'good'];
  if (Number(milestone.deadline) < now) return ['Plazo vencido · reembolsable', 'danger'];
  return ['Pendiente de supervisor', 'neutral'];
}

async function refreshGov() {
  const contract = getContract('GovTrust');
  const [available, latest, events] = await Promise.all([
    contract.availableGuarantee(),
    provider.getBlock('latest'),
    contract.queryFilter(contract.filters.MilestoneCreated(), 0, 'latest')
  ]);
  document.querySelector('#gov-status').innerHTML =
    `${statusChip(`Garantía disponible: ${ethers.formatEther(available)} ETH`, 'good')}<span>Entidad: ${escapeHtml(shorten(deployment.roles.gov.entity))} · Contratista: ${escapeHtml(shorten(deployment.roles.gov.contractor))} · Supervisor: ${escapeHtml(shorten(deployment.roles.gov.supervisor))}</span>`;
  const milestones = await Promise.all([...new Set(events.map(({ args }) => args.milestoneId.toString()))].reverse().map(async (id) => {
    const record = await contract.milestones(id);
    return { id, record };
  }));
  document.querySelector('#gov-events').innerHTML = milestones.length
    ? milestones.slice(0, 10).map(({ id, record }) => {
      const [label, kind] = milestoneState(record, latest.timestamp);
      return `<div class="activity-item"><span>Hito ${escapeHtml(id)} · ${ethers.formatEther(record.amount)} ETH</span><span class="state-chip is-${kind}">${label}</span><span class="muted">vence ${new Date(Number(record.deadline) * 1000).toLocaleString('es')}</span></div>`;
    }).join('')
    : '<p class="empty-activity">Aún no hay hitos creados.</p>';
}

async function refreshPanel() {
  if (!provider || !deployment) return;
  await refreshRoleBalances();
  if (activeCase === 'cold') await refreshCold();
  if (activeCase === 'honey') await refreshHoney();
  if (activeCase === 'vote') await refreshVote();
  if (activeCase === 'agro') await refreshAgro();
  if (activeCase === 'gov') await refreshGov();
}

async function queryHoneyCertificate() {
  const contract = getContract('HoneyLot');
  const lotId = integerId(document.querySelector('#honey-query-id').value, 'ID del lote');
  const [approved, reportId] = await contract.certificate(lotId);
  document.querySelector('#honey-query-result').innerHTML =
    `${statusChip(approved ? 'Certificado emitido' : 'Sin certificado', approved ? 'good' : 'danger')}<span>Lote ${lotId} · hash del informe: <strong>${escapeHtml(reportId)}</strong></span>`;
  setFeedback('success', 'Consulta pública del certificado completada.');
}

async function handleSubmit(event) {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  await waitForSignerUpdate();
  const values = new FormData(form);

  try {
    if (form.id === 'cold-create-form') {
      const lotId = integerId(values.get('lotId'), 'ID del lote');
      await submitTransaction('Lote creado', () => getContract('ColdChain').createLot(lotId));
    } else if (form.id === 'cold-reading-form') {
      const lotId = integerId(values.get('lotId'), 'ID del lote');
      const temperature = parseSigned(values.get('temperature'), 'Temperatura');
      const nonce = integerId(values.get('nonce'), 'Nonce');
      const contract = getContract('ColdChain');
      const payload = ethers.keccak256(
        ethers.AbiCoder.defaultAbiCoder().encode(
          ['uint256', 'int256', 'uint256', 'address'],
          [lotId, temperature, nonce, deployment.contracts.ColdChain]
        )
      );
      const signature = await signHash(payload, values.get('readingSigner'));
      const success = await submitTransaction('Lectura firmada', () =>
        contract.recordReading(lotId, temperature, nonce, signature));
      if (success) form.elements.nonce.value = String(nonce + 1n);
    } else if (form.id === 'cold-deliver-form') {
      const lotId = integerId(values.get('lotId'), 'ID del lote');
      await submitTransaction('Entrega registrada', () => getContract('ColdChain').deliver(lotId));
    } else if (form.id === 'honey-issue-form') {
      const lotId = integerId(values.get('lotId'), 'ID del lote');
      const humidityValue = Number(values.get('humidity'));
      const hmfValue = Number(values.get('hmf'));
      const deltaValue = Number(values.get('delta'));
      if (![humidityValue, hmfValue, deltaValue].every(Number.isFinite)) throw new Error('Revisa los valores del análisis.');
      const humidity = BigInt(Math.round(humidityValue * 100));
      const hmf = BigInt(Math.round(hmfValue * 100));
      const delta = BigInt(Math.round(deltaValue * 10));
      const reportId = hashReportId(values.get('reportId'));
      const nonce = integerId(values.get('nonce'), 'Nonce');
      const contract = getContract('HoneyLot');
      const payload = ethers.keccak256(
        ethers.AbiCoder.defaultAbiCoder().encode(
          ['uint256', 'uint256', 'uint256', 'int256', 'bytes32', 'uint256', 'address'],
          [lotId, humidity, hmf, delta, reportId, nonce, deployment.contracts.HoneyLot]
        )
      );
      const signature = await signHash(payload);
      const success = await submitTransaction('Dictamen firmado', () =>
        contract.issueResult(lotId, humidity, hmf, delta, reportId, nonce, signature));
      if (success) form.elements.nonce.value = String(nonce + 1n);
    } else if (form.id === 'vote-form') {
      const contract = getContract('CommunityVote');
      const option = parseNonnegative(values.get('option'), 'Candidato');
      const proof = voterProof(selectedAccount);
      const processId = await contract.processId();
      const payload = ethers.keccak256(
        ethers.AbiCoder.defaultAbiCoder().encode(
          ['uint256', 'uint256', 'address'],
          [processId, option, deployment.contracts.CommunityVote]
        )
      );
      const signature = await signHash(payload);
      await submitTransaction('Voto firmado', () =>
        contract.castVote(processId, proof || [], option, signature));
    } else if (form.id === 'vote-close-form') {
      await submitTransaction('Proceso cerrado', () => getContract('CommunityVote').close());
    } else if (form.id === 'agro-deposit-form') {
      const amount = ethers.parseEther(String(values.get('amount')));
      await submitTransaction('Garantía depositada', () =>
        getContract('AgroPay').depositGuarantee({ value: amount }));
    } else if (form.id === 'agro-authorize-form') {
      const lotId = integerId(values.get('lotId'), 'ID del lote');
      const producer = values.get('producer');
      const amount = ethers.parseEther(String(values.get('amount')));
      await submitTransaction('Pago autorizado', () =>
        getContract('AgroPay').authorizePayment(lotId, producer, amount));
    } else if (form.id === 'agro-reject-form') {
      const lotId = integerId(values.get('lotId'), 'ID del lote');
      const reason = ethers.id(String(values.get('reason')).trim());
      await submitTransaction('Rechazo registrado', () =>
        getContract('AgroPay').recordRejection(lotId, reason));
    } else if (form.id === 'agro-withdraw-form') {
      await submitTransaction('Saldo retirado', () => getContract('AgroPay').withdraw());
    } else if (form.id === 'agro-audit-form') {
      const lotId = integerId(values.get('lotId'), 'ID del lote');
      const [paid, guarantee] = await getContract('AgroPay').auditReport(lotId);
      setFeedback('success', `Auditoría lote ${lotId}: ${paid ? 'pago autorizado' : 'sin pago autorizado'} · garantía ${ethers.formatEther(guarantee)} ETH`);
    } else if (form.id === 'gov-deposit-form') {
      const amount = ethers.parseEther(String(values.get('amount')));
      await submitTransaction('Garantía depositada', () =>
        getContract('GovTrust').depositGuarantee({ value: amount }));
    } else if (form.id === 'gov-create-form') {
      const milestoneId = integerId(values.get('milestoneId'), 'ID del hito');
      const amount = ethers.parseEther(String(values.get('amount')));
      const days = integerId(values.get('days'), 'Plazo');
      const latest = await provider.getBlock('latest');
      const deadline = BigInt(latest.timestamp) + days * 86400n;
      await submitTransaction('Hito creado', () =>
        getContract('GovTrust').createMilestone(milestoneId, amount, deadline));
    } else if (form.id === 'gov-approve-form') {
      const id = integerId(values.get('milestoneId'), 'ID del hito');
      await submitTransaction('Hito aprobado', () => getContract('GovTrust').approveMilestone(id));
    } else if (form.id === 'gov-pay-form') {
      const id = integerId(values.get('milestoneId'), 'ID del hito');
      await submitTransaction('Hito pagado', () => getContract('GovTrust').payMilestone(id));
    } else if (form.id === 'gov-refund-form') {
      const id = integerId(values.get('milestoneId'), 'ID del hito');
      await submitTransaction('Hito reembolsado', () => getContract('GovTrust').refundMilestone(id));
    } else if (form.id === 'gov-time-form') {
      const secondsValue = integerId(values.get('seconds'), 'Tiempo');
      if (secondsValue > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('El avance de tiempo es demasiado grande.');
      const seconds = Number(secondsValue);
      await provider.send('evm_increaseTime', [seconds]);
      await provider.send('evm_mine', []);
      setFeedback('success', `Reloj local adelantado ${seconds} segundos.`);
      await refreshPanel();
    }
  } catch (error) {
    console.error('Unable to prepare transaction', error);
    setFeedback('error', errorMessage(error));
  }
}

function filterCases() {
  const query = searchInput.value.trim().toLocaleLowerCase('es');
  let visibleCount = 0;
  for (const row of caseRows) {
    const matches = row.dataset.search.includes(query);
    row.hidden = !matches;
    if (matches) visibleCount += 1;
  }
  emptyState.hidden = visibleCount !== 0;
  resultsCount.textContent = `Mostrando ${visibleCount} de ${caseRows.length} casos`;
}

async function connectLocalChain() {
  provider = new ethers.JsonRpcProvider(
    `${window.location.origin}/rpc`,
    31337,
    { staticNetwork: true }
  );
  const chainId = BigInt(await provider.send('eth_chainId', []));
  if (chainId !== 31337n) throw new Error(`Red incorrecta. Esperaba Chain ID 31337 y recibí ${chainId}.`);
  accounts = await provider.send('eth_accounts', []);
  if (accounts.length < 20) throw new Error('Hardhat debe exponer al menos veinte cuentas locales para probar todos los roles.');

  const response = await fetch('/deployed-contracts.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('No encontré contratos desplegados. Ejecuta npm run deploy:local y vuelve a cargar la página.');
  deployment = await response.json();
  if (Number(deployment.chainId) !== 31337) throw new Error('Las direcciones desplegadas no corresponden a la red local actual.');

  selectedAccount = accounts[0];
  signer = await provider.getSigner(selectedAccount);
  walletSelect.innerHTML = accounts.map((address, index) =>
    `<option value="${address}">Cuenta ${index} · ${shorten(address)}</option>`
  ).join('');
  walletSelect.disabled = false;
  document.querySelectorAll('.contract-tab').forEach((button) => { button.disabled = false; });
  networkState.innerHTML = '<span class="live-dot"></span> Hardhat local conectado';
  connectionMessage.className = 'connection-message is-connected';
  connectionMessage.innerHTML = `Cadena local conectada. Cuenta activa: <strong>${shorten(selectedAccount)}</strong>. Los roles y balances son simulados en Hardhat.`;
  renderPanel();
  await refreshPanel();
}

document.querySelectorAll('.contract-tab').forEach((button) => {
  button.addEventListener('click', async () => {
    if (!deployment) return;
    activeCase = button.dataset.contract;
    document.querySelectorAll('.contract-tab').forEach((tab) => tab.classList.toggle('is-active', tab === button));
    renderPanel();
    try {
      await refreshPanel();
    } catch (error) {
      console.error('Unable to read contract state', error);
      setFeedback('error', `No se pudo leer el contrato: ${errorMessage(error)}`);
    }
  });
});

walletSelect.addEventListener('change', () => {
  selectedAccount = walletSelect.value;
  updateRoleButtons();
  const requestedAccount = selectedAccount;
  signerUpdate = (async () => {
    try {
      const nextSigner = await provider.getSigner(requestedAccount);
      if (selectedAccount.toLowerCase() !== requestedAccount.toLowerCase()) return;
      signer = nextSigner;
      connectionMessage.innerHTML = `Cuenta activa: <strong>${shorten(selectedAccount)}</strong>. Las nuevas firmas y transacciones usarán esta cuenta.`;
      await refreshPanel();
    } catch (error) {
      console.error('Unable to refresh after account change', error);
      setFeedback('error', `No se pudo leer el contrato: ${errorMessage(error)}`);
    }
  })();
});

panel.addEventListener('submit', handleSubmit);
panel.addEventListener('click', (event) => {
  const roleButton = event.target.closest('[data-role-index]');
  if (roleButton) {
    walletSelect.value = accounts[Number(roleButton.dataset.roleIndex)];
    walletSelect.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  if (event.target.closest('#honey-query-button')) {
    queryHoneyCertificate().catch((error) => {
      console.error('Unable to query honey certificate', error);
      setFeedback('error', errorMessage(error));
    });
  }
});

searchInput.addEventListener('input', filterCases);
document.addEventListener('keydown', (event) => {
  if (event.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
    event.preventDefault();
    searchInput.focus();
  }
});

connectLocalChain().catch((error) => {
  console.error('Unable to connect to the local blockchain', error);
  networkState.innerHTML = '<span class="live-dot is-error"></span> Sin conexión';
  connectionMessage.className = 'connection-message is-error';
  connectionMessage.textContent = errorMessage(error);
});
