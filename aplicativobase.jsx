import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import jsPDF from "jspdf";
import "jspdf-autotable";

// ===== Utils =====
const uid = () => crypto.randomUUID();
const fmt = (n) => (isNaN(n) ? "-" : Number(n).toLocaleString("pt-BR"));
const fmt2 = (n) => (isNaN(n) ? "-" : Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

// Local storage hook
const useLocal = (key, initial) => {
  const [val, setVal] = useState(() => {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : initial;
  });
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(val));
  }, [key, val]);
  return [val, setVal];
};

// Mini components
const Card = ({ children, className = "" }) => (
  <div className={`rounded-2xl shadow-sm border p-4 bg-white ${className}`}>{children}</div>
);
const Title = ({ children, right }) => (
  <div className="flex items-center justify-between mb-3">
    <h2 className="text-xl font-semibold tracking-tight">{children}</h2>
    {right}
  </div>
);
const Field = (p) => (
  <label className="text-sm grid gap-1">
    <span className="text-gray-600">{p.label}</span>
    <input {...p} className={`border rounded-xl px-3 py-2 ${p.className || ""}`} />
  </label>
);
const Select = ({ label, value, onChange, options }) => (
  <label className="text-sm grid gap-1">
    <span className="text-gray-600">{label}</span>
    <select value={value} onChange={onChange} className="border rounded-xl px-3 py-2">
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  </label>
);
const Btn = ({ children, onClick, kind = "primary" }) => (
  <button
    onClick={onClick}
    className={`px-3 py-2 rounded-xl text-sm font-medium transition hover:shadow ${
      kind === "primary" ? "bg-black text-white" : "border bg-white"
    }`}
  >
    {children}
  </button>
);

// ===== Data Types (simplificados) =====
// herd: id, brinco, nome, sexo, categoria, nascimento, pai, mae, raca, status (ativo/venda/morte), lactacoes
// milkings: id, data, turno, vacaId, litros
// feedings: id, data, lote, ingrediente, kgMs, custoTotal
// health: id, data, animalId|null, evento, produto, dose, custo
// repro: id, data, fmeaId, evento(estro, IA, diagnostico, parto), touro, obs
// paddocks: id, nome, areaHa, capUaas, ocupacaoDias, descansoDias
// costs: id, data, categoria, descricao, valor

// ===== Header & Tabs =====
const Header = () => (
  <div className="flex items-center justify-between">
    <div className="flex items-center gap-3">
      <div className="h-11 w-11 rounded-2xl bg-black text-white grid place-items-center font-bold">GM</div>
      <div>
        <div className="text-2xl font-bold leading-tight">AgroLeite Pro</div>
        <div className="text-sm text-gray-500 -mt-0.5">Gestão completa da pecuária leiteira</div>
      </div>
    </div>
    <a
      className="text-sm underline text-gray-600 hover:text-black"
      href="#"
      onClick={(e) => {
        e.preventDefault();
        window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
      }}
    >
      Precisa de algo sob medida?
    </a>
  </div>
);

const TabBtn = ({ active, onClick, children }) => (
  <button
    onClick={onClick}
    className={`px-3 py-2 rounded-xl text-sm font-medium transition hover:shadow ${
      active ? "bg-black text-white" : "bg-white text-gray-700 border"
    }`}
  >
    {children}
  </button>
);

// ===== Dashboard =====
const Dashboard = ({ herd, milkings, costs }) => {
  // KPIs
  const total = herd.length;
  const lact = herd.filter((a) => a.categoria === "Vaca em lactação").length;
  const daily = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return milkings.filter((m) => m.data === today).reduce((s, m) => s + Number(m.litros || 0), 0);
  }, [milkings]);
  const media = lact ? daily / lact : 0;

  // Serie últimos 30 dias
  const last30 = useMemo(() => {
    const map = new Map();
    milkings.forEach((m) => {
      const v = Number(m.litros || 0);
      map.set(m.data, (map.get(m.data) || 0) + v);
    });
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-30)
      .map(([data, litros]) => ({ data, litros }));
  }, [milkings]);

  const custoLeite = useMemo(() => {
    // custo dos últimos 30 dias / litros últimos 30 dias
    const totalCusto = costs
      .filter((c) => {
        const d = new Date(c.data);
        const diff = (Date.now() - d.getTime()) / (1000 * 60 * 60 * 24);
        return diff <= 30;
      })
      .reduce((s, c) => s + Number(c.valor || 0), 0);
    const litros30 = last30.reduce((s, d) => s + d.litros, 0);
    return litros30 ? totalCusto / litros30 : 0;
  }, [costs, last30]);

  return (
    <div className="grid gap-4">
      <div className="grid md:grid-cols-4 gap-4">
        <Card>
          <div className="text-3xl font-bold">{fmt(total)}</div>
          <div className="text-sm text-gray-500">Animais</div>
        </Card>
        <Card>
          <div className="text-3xl font-bold">{fmt(lact)}</div>
          <div className="text-sm text-gray-500">Lactantes</div>
        </Card>
        <Card>
          <div className="text-3xl font-bold">{fmt2(daily)}</div>
          <div className="text-sm text-gray-500">Leite hoje (L)</div>
        </Card>
        <Card>
          <div className="text-3xl font-bold">R$ {fmt2(custoLeite)}</div>
          <div className="text-sm text-gray-500">Custo/L (30 dias)</div>
        </Card>
      </div>

      <Card>
        <Title>Produção (últimos 30 dias)</Title>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={last30} margin={{ left: 8, right: 8, top: 8, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="data" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Line type="monotone" dataKey="litros" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
};

// ===== CRUD helpers =====
const useCrud = (key, initial = []) => {
  const [items, setItems] = useLocal(key, initial);
  const add = (obj) => setItems([{ id: uid(), ...obj }, ...items]);
  const del = (id) => setItems(items.filter((i) => i.id !== id));
  const upd = (id, patch) => setItems(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  return { items, add, del, upd };
};

// ===== Rebanho =====
const Herd = ({ herdCrud }) => {
  const [f, setF] = useState({
    brinco: "",
    nome: "",
    sexo: "F",
    categoria: "Vaca em lactação",
    nascimento: "",
    raca: "Mestiço",
    status: "Ativo",
  });

  const add = () => {
    if (!f.brinco) return alert("Informe o brinco");
    herdCrud.add(f);
    setF({ ...f, brinco: "", nome: "" });
  };

  return (
    <div className="grid gap-4">
      <Card>
        <Title>Cadastro de Animal</Title>
        <div className="grid md:grid-cols-6 gap-3">
          <Field label="Brinco" value={f.brinco} onChange={(e) => setF({ ...f, brinco: e.target.value })} />
          <Field label="Nome" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />
          <Select
            label="Sexo"
            value={f.sexo}
            onChange={(e) => setF({ ...f, sexo: e.target.value })}
            options={[{ value: "F", label: "Fêmea" }, { value: "M", label: "Macho" }]}
          />
          <Select
            label="Categoria"
            value={f.categoria}
            onChange={(e) => setF({ ...f, categoria: e.target.value })}
            options={[
              "Bezerro(a)",
              "Novilha",
              "Vaca seca",
              "Vaca em lactação",
              "Touro",
            ].map((x) => ({ value: x, label: x }))}
          />
          <Field type="date" label="Nascimento" value={f.nascimento} onChange={(e) => setF({ ...f, nascimento: e.target.value })} />
          <Field label="Raça" value={f.raca} onChange={(e) => setF({ ...f, raca: e.target.value })} />
          <Select
            label="Status"
            value={f.status}
            onChange={(e) => setF({ ...f, status: e.target.value })}
            options={["Ativo", "Venda", "Morte"].map((x) => ({ value: x, label: x }))}
          />
        </div>
        <div className="mt-3 flex gap-2">
          <Btn onClick={add}>Salvar animal</Btn>
        </div>
      </Card>

      <Card>
        <Title>Rebanho</Title>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="py-2">Brinco</th>
                <th>Nome</th>
                <th>Sexo</th>
                <th>Categoria</th>
                <th>Nascimento</th>
                <th>Raça</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {herdCrud.items.map((a) => (
                <tr key={a.id} className="border-t">
                  <td className="py-2">{a.brinco}</td>
                  <td>{a.nome}</td>
                  <td>{a.sexo}</td>
                  <td>{a.categoria}</td>
                  <td>{a.nascimento}</td>
                  <td>{a.raca}</td>
                  <td>{a.status}</td>
                  <td className="text-right">
                    <Btn kind="secondary" onClick={() => herdCrud.del(a.id)}>Excluir</Btn>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

// ===== Ordenhas =====
const Milkings = ({ herd, milkCrud }) => {
  const [f, setF] = useState({ data: new Date().toISOString().slice(0, 10), turno: "Manhã", vacaId: "", litros: "" });
  const add = () => {
    if (!f.vacaId || !f.litros) return alert("Informe vaca e litros");
    milkCrud.add(f);
    setF({ ...f, litros: "" });
  };
  return (
    <div className="grid gap-4">
      <Card>
        <Title>Registrar Ordenha</Title>
        <div className="grid md:grid-cols-6 gap-3">
          <Field type="date" label="Data" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} />
          <Select label="Turno" value={f.turno} onChange={(e) => setF({ ...f, turno: e.target.value })} options={["Manhã", "Tarde", "Noite"].map((x) => ({ value: x, label: x }))} />
          <label className="text-sm grid gap-1">
            <span className="text-gray-600">Vaca</span>
            <select value={f.vacaId} onChange={(e) => setF({ ...f, vacaId: e.target.value })} className="border rounded-xl px-3 py-2">
              <option value="">Selecione</option>
              {herd.filter((a) => a.categoria.includes("Vaca")).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.brinco} - {a.nome || a.raca}
                </option>
              ))}
            </select>
          </label>
          <Field label="Litros" type="number" step="0.01" value={f.litros} onChange={(e) => setF({ ...f, litros: e.target.value })} />
        </div>
        <div className="mt-3 flex gap-2">
          <Btn onClick={add}>Salvar</Btn>
        </div>
      </Card>

      <Card>
        <Title>Registros</Title>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="py-2">Data</th>
                <th>Turno</th>
                <th>Vaca</th>
                <th>Litros</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {milkCrud.items.map((m) => {
                const vaca = herd.find((a) => a.id === m.vacaId);
                return (
                  <tr key={m.id} className="border-t">
                    <td className="py-2">{m.data}</td>
                    <td>{m.turno}</td>
                    <td>{vaca ? `${vaca.brinco} - ${vaca.nome || vaca.raca}` : "-"}</td>
                    <td>{fmt2(m.litros)}</td>
                    <td className="text-right"><Btn kind="secondary" onClick={() => milkCrud.del(m.id)}>Excluir</Btn></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

// ===== Alimentação =====
const Feeding = ({ feedCrud }) => {
  const [f, setF] = useState({ data: new Date().toISOString().slice(0, 10), lote: "Lote 1", ingrediente: "Ração 24%", kgMs: "", custoTotal: "" });
  const add = () => {
    if (!f.ingrediente || !f.kgMs) return alert("Preencha ingrediente e kg MS");
    feedCrud.add(f);
    setF({ ...f, kgMs: "", custoTotal: "" });
  };
  const totalKg = feedCrud.items.reduce((s, i) => s + Number(i.kgMs || 0), 0);
  const totalCusto = feedCrud.items.reduce((s, i) => s + Number(i.custoTotal || 0), 0);
  const custoKg = totalKg ? totalCusto / totalKg : 0;
  return (
    <div className="grid gap-4">
      <Card>
        <Title>Registrar Fornecimento</Title>
        <div className="grid md:grid-cols-6 gap-3">
          <Field type="date" label="Data" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} />
          <Field label="Lote" value={f.lote} onChange={(e) => setF({ ...f, lote: e.target.value })} />
          <Field label="Ingrediente" value={f.ingrediente} onChange={(e) => setF({ ...f, ingrediente: e.target.value })} />
          <Field label="Kg MS" type="number" step="0.01" value={f.kgMs} onChange={(e) => setF({ ...f, kgMs: e.target.value })} />
          <Field label="Custo total (R$)" type="number" step="0.01" value={f.custoTotal} onChange={(e) => setF({ ...f, custoTotal: e.target.value })} />
        </div>
        <div className="mt-3 flex gap-2"><Btn onClick={add}>Salvar</Btn></div>
      </Card>
      <div className="grid md:grid-cols-3 gap-4">
        <Card>
          <div className="text-2xl font-bold">{fmt2(totalKg)} kg</div>
          <div className="text-sm text-gray-500">MS registrada</div>
        </Card>
        <Card>
          <div className="text-2xl font-bold">R$ {fmt2(totalCusto)}</div>
          <div className="text-sm text-gray-500">Custo total</div>
        </Card>
        <Card>
          <div className="text-2xl font-bold">R$ {fmt2(custoKg)}</div>
          <div className="text-sm text-gray-500">Custo por kg MS</div>
        </Card>
      </div>

      <Card>
        <Title>Registros</Title>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="py-2">Data</th>
                <th>Lote</th>
                <th>Ingrediente</th>
                <th>Kg MS</th>
                <th>Custo (R$)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {feedCrud.items.map((i) => (
                <tr key={i.id} className="border-t">
                  <td className="py-2">{i.data}</td>
                  <td>{i.lote}</td>
                  <td>{i.ingrediente}</td>
                  <td>{fmt2(i.kgMs)}</td>
                  <td>{fmt2(i.custoTotal)}</td>
                  <td className="text-right"><Btn kind="secondary" onClick={() => feedCrud.del(i.id)}>Excluir</Btn></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

// ===== Sanidade =====
const Health = ({ healthCrud, herd }) => {
  const [f, setF] = useState({ data: new Date().toISOString().slice(0, 10), animalId: "", evento: "Vermifugação", produto: "", dose: "", custo: "" });
  const add = () => {
    healthCrud.add(f);
    setF({ ...f, produto: "", dose: "", custo: "" });
  };
  return (
    <div className="grid gap-4">
      <Card>
        <Title>Tratamentos</Title>
        <div className="grid md:grid-cols-6 gap-3">
          <Field type="date" label="Data" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} />
          <label className="text-sm grid gap-1">
            <span className="text-gray-600">Animal (opcional)</span>
            <select value={f.animalId} onChange={(e) => setF({ ...f, animalId: e.target.value })} className="border rounded-xl px-3 py-2">
              <option value="">Lote/Coletivo</option>
              {herd.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.brinco} - {a.nome || a.raca}
                </option>
              ))}
            </select>
          </label>
          <Field label="Evento" value={f.evento} onChange={(e) => setF({ ...f, evento: e.target.value })} />
          <Field label="Produto" value={f.produto} onChange={(e) => setF({ ...f, produto: e.target.value })} />
          <Field label="Dose" value={f.dose} onChange={(e) => setF({ ...f, dose: e.target.value })} />
          <Field label="Custo (R$)" type="number" step="0.01" value={f.custo} onChange={(e) => setF({ ...f, custo: e.target.value })} />
        </div>
        <div className="mt-3 flex gap-2"><Btn onClick={add}>Salvar</Btn></div>
      </Card>

      <Card>
        <Title>Registros</Title>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="py-2">Data</th>
                <th>Animal</th>
                <th>Evento</th>
                <th>Produto</th>
                <th>Dose</th>
                <th>Custo</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {healthCrud.items.map((i) => {
                const a = herd.find((x) => x.id === i.animalId);
                return (
                  <tr key={i.id} className="border-t">
                    <td className="py-2">{i.data}</td>
                    <td>{a ? `${a.brinco} - ${a.nome || a.raca}` : "Coletivo"}</td>
                    <td>{i.evento}</td>
                    <td>{i.produto}</td>
                    <td>{i.dose}</td>
                    <td>{fmt2(i.custo)}</td>
                    <td className="text-right"><Btn kind="secondary" onClick={() => healthCrud.del(i.id)}>Excluir</Btn></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

// ===== Reprodução =====
const Repro = ({ reproCrud, herd }) => {
  const [f, setF] = useState({ data: new Date().toISOString().slice(0, 10), fmeaId: "", evento: "Estro", touro: "", obs: "" });
  const add = () => {
    reproCrud.add(f);
    setF({ ...f, obs: "" });
  };
  return (
    <div className="grid gap-4">
      <Card>
        <Title>Eventos Reprodutivos</Title>
        <div className="grid md:grid-cols-6 gap-3">
          <Field type="date" label="Data" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} />
          <label className="text-sm grid gap-1">
            <span className="text-gray-600">Fêmea</span>
            <select value={f.fmeaId} onChange={(e) => setF({ ...f, fmeaId: e.target.value })} className="border rounded-xl px-3 py-2">
              <option value="">Selecione</option>
              {herd.filter((a) => a.sexo === "F").map((a) => (
                <option key={a.id} value={a.id}>
                  {a.brinco} - {a.nome || a.raca}
                </option>
              ))}
            </select>
          </label>
          <Select label="Evento" value={f.evento} onChange={(e) => setF({ ...f, evento: e.target.value })} options={["Estro", "IA", "Diagnóstico+", "Diagnóstico-", "Parto"].map((x) => ({ value: x, label: x }))} />
          <Field label="Touro/Paj" value={f.touro} onChange={(e) => setF({ ...f, touro: e.target.value })} />
          <Field label="Obs" value={f.obs} onChange={(e) => setF({ ...f, obs: e.target.value })} />
        </div>
        <div className="mt-3 flex gap-2"><Btn onClick={add}>Salvar</Btn></div>
      </Card>

      <Card>
        <Title>Registros</Title>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="py-2">Data</th>
                <th>Fêmea</th>
                <th>Evento</th>
                <th>Touro/Paj</th>
                <th>Obs</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {reproCrud.items.map((i) => {
                const a = herd.find((x) => x.id === i.fmeaId);
                return (
                  <tr key={i.id} className="border-t">
                    <td className="py-2">{i.data}</td>
                    <td>{a ? `${a.brinco} - ${a.nome || a.raca}` : "-"}</td>
                    <td>{i.evento}</td>
                    <td>{i.touro}</td>
                    <td>{i.obs}</td>
                    <td className="text-right"><Btn kind="secondary" onClick={() => reproCrud.del(i.id)}>Excluir</Btn></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

// ===== Piquetes (rotacionado) =====
const Paddocks = ({ padCrud }) => {
  const [f, setF] = useState({ nome: "P1", areaHa: "", ocupacaoDias: 1, descansoDias: 28 });
  const add = () => {
    if (!f.nome) return;
    padCrud.add(f);
    setF({ ...f, nome: "", areaHa: "" });
  };
  return (
    <div className="grid gap-4">
      <Card>
        <Title>Piquetes</Title>
        <div className="grid md:grid-cols-6 gap-3">
          <Field label="Nome" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />
          <Field label="Área (ha)" type="number" step="0.01" value={f.areaHa} onChange={(e) => setF({ ...f, areaHa: e.target.value })} />
          <Field label="Ocupação (dias)" type="number" value={f.ocupacaoDias} onChange={(e) => setF({ ...f, ocupacaoDias: e.target.value })} />
          <Field label="Descanso (dias)" type="number" value={f.descansoDias} onChange={(e) => setF({ ...f, descansoDias: e.target.value })} />
        </div>
        <div className="mt-3 flex gap-2"><Btn onClick={add}>Adicionar</Btn></div>
      </Card>

      <Card>
        <Title>Lista</Title>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="py-2">Nome</th>
                <th>Área (ha)</th>
                <th>Ocupação</th>
                <th>Descanso</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {padCrud.items.map((p) => (
                <tr key={p.id} className="border-t">
                  <td className="py-2">{p.nome}</td>
                  <td>{fmt2(p.areaHa)}</td>
                  <td>{p.ocupacaoDias} d</td>
                  <td>{p.descansoDias} d</td>
                  <td className="text-right"><Btn kind="secondary" onClick={() => padCrud.del(p.id)}>Excluir</Btn></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

// ===== Custos =====
const Costs = ({ costCrud }) => {
  const [f, setF] = useState({ data: new Date().toISOString().slice(0, 10), categoria: "Ração", descricao: "", valor: "" });
  const add = () => {
    if (!f.valor) return alert("Informe o valor");
    costCrud.add(f);
    setF({ ...f, descricao: "", valor: "" });
  };
  const total = costCrud.items.reduce((s, i) => s + Number(i.valor || 0), 0);
  return (
    <div className="grid gap-4">
      <Card>
        <Title>Registrar Custo</Title>
        <div className="grid md:grid-cols-6 gap-3">
          <Field type="date" label="Data" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} />
          <Select label="Categoria" value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })} options={["Ração", "Mineral", "Mão de obra", "Sanidade", "Energia", "Manutenção", "Outros"].map((x) => ({ value: x, label: x }))} />
          <Field label="Descrição" value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} />
          <Field label="Valor (R$)" type="number" step="0.01" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} />
        </div>
        <div className="mt-3 flex gap-2"><Btn onClick={add}>Salvar</Btn></div>
      </Card>

      <div className="grid md:grid-cols-3 gap-4">
        <Card>
          <div className="text-2xl font-bold">R$ {fmt2(total)}</div>
          <div className="text-sm text-gray-500">Total lançado</div>
        </Card>
      </div>

      <Card>
        <Title>Registros</Title>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="py-2">Data</th>
                <th>Categoria</th>
                <th>Descrição</th>
                <th>Valor</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {costCrud.items.map((i) => (
                <tr key={i.id} className="border-t">
                  <td className="py-2">{i.data}</td>
                  <td>{i.categoria}</td>
                  <td>{i.descricao}</td>
                  <td>{fmt2(i.valor)}</td>
                  <td className="text-right"><Btn kind="secondary" onClick={() => costCrud.del(i.id)}>Excluir</Btn></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

// ===== Relatórios =====
const Reports = ({ herd, milkings, costs, health, repro }) => {
  const todayMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
  const [mes, setMes] = useState(todayMonth);

  const inMonth = (iso) => iso?.startsWith(mes);

  const litrosMes = useMemo(() => milkings.filter((m) => inMonth(m.data)).reduce((s, m) => s + Number(m.litros || 0), 0), [milkings, mes]);
  const ordenhasDias = useMemo(() => {
    const map = new Map();
    milkings.filter((m) => inMonth(m.data)).forEach((m) => {
      map.set(m.data, (map.get(m.data) || 0) + Number(m.litros || 0));
    });
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([data, litros]) => ({ data, litros }));
  }, [milkings, mes]);

  const custoMes = useMemo(() => costs.filter((c) => inMonth(c.data)).reduce((s, c) => s + Number(c.valor || 0), 0), [costs, mes]);
  const custoSanidade = useMemo(() => health.filter((h) => inMonth(h.data)).reduce((s, h) => s + Number(h.custo || 0), 0), [health, mes]);
  const custoLitro = litrosMes ? custoMes / litrosMes : 0;

  const lactantes = herd.filter((a) => a.categoria === "Vaca em lactação");
  const mediaVacaDia = lactantes.length ? (litrosMes / (ordenhasDias.length || 1)) / lactantes.length : 0;

  const rankingVacas = useMemo(() => {
    const map = new Map();
    milkings.filter((m) => inMonth(m.data)).forEach((m) => {
      map.set(m.vacaId, (map.get(m.vacaId) || 0) + Number(m.litros || 0));
    });
    const arr = [...map.entries()].map(([vacaId, litros]) => {
      const a = herd.find((x) => x.id === vacaId);
      return { vaca: a ? `${a.brinco} - ${a.nome || a.raca}` : vacaId || "-", litros };
    });
    return arr.sort((a, b) => b.litros - a.litros).slice(0, 10);
  }, [milkings, mes, herd]);

  const gerarPDF = () => {
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const pad = 32;
    doc.setFontSize(16);
    doc.text("Relatório Mensal – AgroLeite Pro", pad, 40);
    doc.setFontSize(10);
    doc.text(`Mês: ${mes}`, pad, 58);

    // KPIs
    doc.setFontSize(12);
    doc.text(`Litros no mês: ${fmt2(litrosMes)}`, pad, 84);
    doc.text(`Custo total no mês: R$ ${fmt2(custoMes)}`, pad, 100);
    doc.text(`Custo por litro: R$ ${fmt2(custoLitro)}`, pad, 116);
    doc.text(`Sanidade no mês: R$ ${fmt2(custoSanidade)}`, pad, 132);
    doc.text(`Lactantes: ${lactantes.length} | Média por vaca/dia: ${fmt2(mediaVacaDia)} L`, pad, 148);

    // Tabela diária
    doc.autoTable({
      startY: 170,
      head: [["Data", "Litros"]],
      body: ordenhasDias.map((d) => [d.data, fmt2(d.litros)]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [0, 0, 0] },
      margin: { left: pad, right: pad },
    });

    // Ranking
    doc.autoTable({
      startY: doc.lastAutoTable.finalY + 16,
      head: [["Top 10 vacas (mês)", "Litros"]],
      body: rankingVacas.map((r) => [r.vaca, fmt2(r.litros)]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [0, 0, 0] },
      margin: { left: pad, right: pad },
    });

    // Custos por categoria
    const porCategoria = (() => {
      const map = new Map();
      costs.filter((c) => inMonth(c.data)).forEach((c) => map.set(c.categoria, (map.get(c.categoria) || 0) + Number(c.valor || 0)));
      return [...map.entries()].sort((a, b) => b[1] - a[1]);
    })();

    doc.autoTable({
      startY: doc.lastAutoTable.finalY + 16,
      head: [["Categoria de custo", "Valor (R$)"]],
      body: porCategoria.map(([cat, v]) => [cat, fmt2(v)]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [0, 0, 0] },
      margin: { left: pad, right: pad },
    });

    doc.save(`Relatorio_AgroLeite_${mes}.pdf`);
  };

  return (
    <div className="grid gap-4">
      <Card>
        <Title right={<div className="flex gap-2 items-end">
          <label className="text-sm grid gap-1">
            <span className="text-gray-600">Mês</span>
            <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} className="border rounded-xl px-3 py-2" />
          </label>
          <Btn onClick={gerarPDF}>Gerar PDF</Btn>
        </div>}>Relatórios Mensais</Title>
        <div className="grid md:grid-cols-5 gap-4">
          <Card>
            <div className="text-sm text-gray-500">Litros no mês</div>
            <div className="text-2xl font-bold">{fmt2(litrosMes)}</div>
          </Card>
          <Card>
            <div className="text-sm text-gray-500">Custo no mês</div>
            <div className="text-2xl font-bold">R$ {fmt2(custoMes)}</div>
          </Card>
          <Card>
            <div className="text-sm text-gray-500">Custo por litro</div>
            <div className="text-2xl font-bold">R$ {fmt2(custoLitro)}</div>
          </Card>
          <Card>
            <div className="text-sm text-gray-500">Sanidade (mês)</div>
            <div className="text-2xl font-bold">R$ {fmt2(custoSanidade)}</div>
          </Card>
          <Card>
            <div className="text-sm text-gray-500">Média vaca/dia</div>
            <div className="text-2xl font-bold">{fmt2(mediaVacaDia)} L</div>
          </Card>
        </div>
      </Card>

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <Title>Produção diária no mês</Title>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500">
                  <th className="py-2">Data</th>
                  <th>Litros</th>
                </tr>
              </thead>
              <tbody>
                {ordenhasDias.map((d) => (
                  <tr key={d.data} className="border-t">
                    <td className="py-2">{d.data}</td>
                    <td>{fmt2(d.litros)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <Title>Top 10 vacas do mês</Title>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500">
                  <th className="py-2">Vaca</th>
                  <th>Litros</th>
                </tr>
              </thead>
              <tbody>
                {rankingVacas.map((r, idx) => (
                  <tr key={r.vaca + idx} className="border-t">
                    <td className="py-2">{r.vaca}</td>
                    <td>{fmt2(r.litros)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
};

// ===== App Root =====
export default function AgroLeitePro() {
  // Stores
  const herdCrud = useCrud("al.herd", []);
  const milkCrud = useCrud("al.milkings", []);
  const feedCrud = useCrud("al.feedings", []);
  const healthCrud = useCrud("al.health", []);
  const reproCrud = useCrud("al.repro", []);
  const padCrud = useCrud("al.paddocks", []);
  const costCrud = useCrud("al.costs", []);

  const tabs = useMemo(
    () => [
      { id: "dashboard", label: "Dashboard" },
      { id: "herd", label: "Rebanho" },
      { id: "milk", label: "Ordenhas" },
      { id: "feed", label: "Alimentação" },
      { id: "health", label: "Sanidade" },
      { id: "repro", label: "Reprodução" },
      { id: "paddocks", label: "Piquetes" },
      { id: "costs", label: "Custos" },
      { id: "reports", label: "Relatórios" },
      { id: "settings", label: "Config" },
    ],
    []
  );
  const [tab, setTab] = useState("dashboard");

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-6">
        <Header />

        <div className="flex gap-2 mt-6 overflow-x-auto">
          {tabs.map((t) => (
            <TabBtn key={t.id} active={tab === t.id} onClick={() => setTab(t.id)}>
              {t.label}
            </TabBtn>
          ))}
        </div>

        <motion.div layout className="mt-6 grid gap-4">
          {tab === "dashboard" && (
            <Dashboard herd={herdCrud.items} milkings={milkCrud.items} costs={costCrud.items} />
          )}
          {tab === "herd" && <Herd herdCrud={herdCrud} />}
          {tab === "milk" && <Milkings herd={herdCrud.items} milkCrud={milkCrud} />}
          {tab === "feed" && <Feeding feedCrud={feedCrud} />}
          {tab === "health" && <Health healthCrud={healthCrud} herd={herdCrud.items} />}
          {tab === "repro" && <Repro reproCrud={reproCrud} herd={herdCrud.items} />}
          {tab === "paddocks" && <Paddocks padCrud={padCrud} />}
          {tab === "costs" && <Costs costCrud={costCrud} />}
          {tab === "reports" && (
            <Reports
              herd={herdCrud.items}
              milkings={milkCrud.items}
              costs={costCrud.items}
              health={healthCrud.items}
              repro={reproCrud.items}
            />
          )}
          {tab === "settings" && (
            <Settings
              stores={{
                "al.herd": herdCrud.items,
                "al.milkings": milkCrud.items,
                "al.feedings": feedCrud.items,
                "al.health": healthCrud.items,
                "al.repro": reproCrud.items,
                "al.paddocks": padCrud.items,
                "al.costs": costCrud.items,
              }}
            />
          )}
        </motion.div>

        <div className="mt-10 text-center text-xs text-gray-500">
          Feito com ❤️ para sua fazenda. Próximos upgrades: relatórios PDF avançados (IEP, IEPF, taxa prenhez), integrações (balança/leiteira), multiusuário com login, metas por lote, calendário inteligente.
        </div>
      </div>
    </div>
  );
}
