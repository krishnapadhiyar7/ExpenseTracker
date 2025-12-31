import { useEffect, useMemo, useRef, useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";



function currency(n) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n || 0);
}

const CATEGORIES = ["Food", "Travel", "Rent", "Shopping", "Salary", "Misc"];
const COLORS = [
  "#22c55e",
  "#3b82f6",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#64748b",
];



export default function App() {
  const insightsRef = useRef(null);
  const graphRef = useRef(null);

  const [text, setText] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("credit");
  const [category, setCategory] = useState("Misc");
  const [editingId, setEditingId] = useState(null);

  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");

  const [transactions, setTransactions] = useState(() => {
    try {
      const saved = localStorage.getItem("transactions");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem("transactions", JSON.stringify(transactions));
  }, [transactions]);


  const { income, expense, balance } = useMemo(() => {
    const income = transactions
      .filter((t) => t.type === "credit")
      .reduce((s, t) => s + t.amount, 0);

    const expense = transactions
      .filter((t) => t.type === "debit")
      .reduce((s, t) => s + t.amount, 0);

    return { income, expense, balance: income - expense };
  }, [transactions]);



  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      const matchSearch = t.text.toLowerCase().includes(search.toLowerCase());
      const matchType = filterType === "all" || t.type === filterType;
      const matchCategory =
        filterCategory === "all" || t.category === filterCategory;
      return matchSearch && matchType && matchCategory;
    });
  }, [transactions, search, filterType, filterCategory]);



  const chartData = useMemo(() => {
    const map = {};
    CATEGORIES.forEach((c) => (map[c] = 0));

    transactions.forEach((t) => {
      if (t.type === "debit") map[t.category] += t.amount;
    });

    return Object.entries(map)
      .filter(([, v]) => v > 0)
      .map(([name, value]) => ({ name, value }));
  }, [transactions]);

  
  const insights = useMemo(() => {
    const msgs = [];
    const now = new Date();

    const monthTx = transactions.filter((t) => {
      const d = new Date(t.createdAt);
      return (
        d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
      );
    });

    let credit = 0;
    let debit = 0;
    const categoryMap = {};

    monthTx.forEach((t) => {
      if (t.type === "credit") credit += t.amount;
      if (t.type === "debit") {
        debit += t.amount;
        categoryMap[t.category] = (categoryMap[t.category] || 0) + t.amount;
      }
    });

    if (debit > 0) msgs.push(`You spent ${currency(debit)} this month.`);

    const savings = credit - debit;
    if (savings > 0) msgs.push(`You saved ${currency(savings)} this month.`);
    else if (savings < 0)
      msgs.push(`You overspent by ${currency(Math.abs(savings))}.`);

    const topCategory = Object.entries(categoryMap).sort(
      (a, b) => b[1] - a[1]
    )[0];

    if (topCategory) msgs.push(`You spent the most on ${topCategory[0]}.`);

    if (!msgs.length) msgs.push("Start adding transactions to see insights.");

    return msgs;
  }, [transactions]);

 

  function addOrUpdateTransaction(e) {
    e.preventDefault();
    const amt = Number(amount);
    if (!text.trim() || amt <= 0) return;

    if (editingId) {
      setTransactions((prev) =>
        prev.map((t) =>
          t.id === editingId ? { ...t, text, amount: amt, type, category } : t
        )
      );
      setEditingId(null);
    } else {
      setTransactions((prev) => [
        {
          id: crypto.randomUUID(),
          text,
          amount: amt,
          type,
          category,
          createdAt: Date.now(),
        },
        ...prev,
      ]);
    }

    setText("");
    setAmount("");
    setCategory("Misc");
    setType("credit");
  }

  function editTransaction(t) {
    setEditingId(t.id);
    setText(t.text);
    setAmount(t.amount);
    setType(t.type);
    setCategory(t.category);
  }

  function removeTransaction(id) {
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  }

  function exportCSV() {
    const header = "Title,Amount,Type,Category,Date\n";
    const rows = transactions.map(
      (t) =>
        `${t.text},${t.amount},${t.type},${t.category},${new Date(
          t.createdAt
        ).toLocaleString()}`
    );
    const blob = new Blob([header + rows.join("\n")], {
      type: "text/csv",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "expense-tracker.csv";
    a.click();
    URL.revokeObjectURL(url);
  }



  return (
    <div className="app">
      {/* LEFT PANEL */}
      <aside className="left-panel">
        <header>
          <h1>Expense Tracker</h1>
        </header>

        <section className="cards">
          <div className="card">
            <span className="label">Balance</span>
            <div className="value">{currency(balance)}</div>
          </div>
          <div className="card credit">
            <span className="label">Credit</span>
            <div className="value pos">{currency(income)}</div>
          </div>
          <div className="card debit">
            <span className="label">Debit</span>
            <div className="value neg">{currency(expense)}</div>
          </div>
        </section>

        <form className="form" onSubmit={addOrUpdateTransaction}>
          <input
            placeholder="Title"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <input
            type="number"
            placeholder="Amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />

          <div className="category-row">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                className={`cat-btn ${category === c ? "active" : ""}`}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="toggle">
            <button
              type="button"
              className={`toggle-btn credit ${
                type === "credit" ? "active" : ""
              }`}
              onClick={() => setType("credit")}
            >
              + Credit
            </button>
            <button
              type="button"
              className={`toggle-btn debit ${type === "debit" ? "active" : ""}`}
              onClick={() => setType("debit")}
            >
              − Debit
            </button>
          </div>

          <button className="btn primary">
            {editingId ? "Update" : "Add"}
          </button>
        </form>

        <footer className="foot">
          <small>Made by Krishna Padhiyar with ❤️</small>
        </footer>
      </aside>

      
      <main className="right-panel">
       
        <div className="filters">
          <input
            placeholder="Search transactions…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        
        <div className="transactions-section">
          <div className="transactions-container">
            <ul className="list">
              {filteredTransactions.map((t) => (
                <li key={t.id} className={`item ${t.type}`}>
                  <div className="left">
                    <div className="title">{t.text}</div>
                    <span className="pill">{t.category}</span>
                  </div>
                  <div className="right">
                    <div className="amt">
                      {t.type === "credit" ? "+" : "-"}
                      {currency(t.amount)}
                    </div>
                    <button className="edit" onClick={() => editTransaction(t)}>
                      ✎
                    </button>
                    <button
                      className="delete"
                      onClick={() => removeTransaction(t.id)}
                    >
                      ×
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          
          <div className="actions">
            <button
              className="action-btn insights-btn"
              onClick={() =>
                insightsRef.current.scrollIntoView({ behavior: "smooth" })
              }
            >
              View Insights
            </button>

            <button className="action-btn export-btn" onClick={exportCSV}>
              Export CSV
            </button>

            <button
              className="action-btn graphs-btn"
              onClick={() =>
                graphRef.current.scrollIntoView({ behavior: "smooth" })
              }
            >
              View Graphs
            </button>
          </div>
        </div>

        
        <section ref={insightsRef} className="insights">
          <h3>Insights</h3>
          <ul>
            {insights.map((msg, i) => (
              <li key={i}>{msg}</li>
            ))}
          </ul>
        </section>

        <section ref={graphRef} className="chart-box">
          <h3>Expense by Category</h3>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={90}
                  label={({ name, value, percent }) =>
                    `${name}: ₹${value} (${(percent * 100).toFixed(0)}%)`
                  }
                  labelLine={false}
                >
                  {chartData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>

                <Tooltip formatter={(v) => currency(v)} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p style={{ color: "#94a3b8", fontSize: "14px" }}>
              Add debit transactions to see graphs.
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
