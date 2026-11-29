import { useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, Alert } from 'react-native';
import ReportShell, { reportStyles as s, getRange } from '../../components/ReportShell';
import { apiGet } from '../../api';

const rs = (paise) => {
  const v = paise / 100;
  const sign = v < 0 ? '-' : '';
  const a = Math.abs(v);
  return `${sign}₹ ${a.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(a) ? 0 : 2, maximumFractionDigits: 2 })}`;
};

const qtyText = (n) => (Number.isInteger(n) ? n.toFixed(1) : String(Math.round(n * 100) / 100));

export default function ProfitLoss() {
  const [period, setPeriod] = useState('today');
  const [data, setData] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setData(null);

    const { start, end } = getRange(period);
    apiGet(`/reports/profit-loss?start=${start.toISOString()}&end=${end.toISOString()}`)
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e) => {
        if (!cancelled) {
          Alert.alert('Error', e.message);
          setData({ rows: [], totalSales: 0, totalProfit: 0, totalQty: 0 });
        }
      });

    return () => { cancelled = true; };
  }, [period]);

  return (
    <ReportShell title="Profit & Loss Report" period={period} setPeriod={setPeriod}>
      {!data ? (
        <ActivityIndicator style={{ marginTop: 40 }} size="large" color="#0052cc" />
      ) : (
        <ScrollView>
          <View style={s.stats}>
            <View style={s.stat}>
              <Text style={s.statLabel}>Total Sales</Text>
              <Text style={s.statValue}>{rs(data.totalSales)}</Text>
            </View>
            <View style={s.stat}>
              <Text style={s.statLabel}>Total Profit</Text>
              <Text style={[s.statValue, { color: data.totalProfit < 0 ? '#c0392b' : '#222' }]}>
                {rs(data.totalProfit)}
              </Text>
            </View>
            <View style={s.stat}>
              <Text style={s.statLabel}>Total Sales Qty</Text>
              <Text style={s.statValue}>{qtyText(data.totalQty)}</Text>
            </View>
          </View>

          {data.rows.length === 0 && <Text style={s.empty}>No sales in this period</Text>}

          {data.rows.map((r) => (
            <View key={r._id} style={s.card}>
              <Text style={s.cardTitle}>{r.name}</Text>
              <View style={s.grid}>
                <View style={s.cell}>
                  <Text style={s.cellLabel}>Sales qty in time period</Text>
                  <Text style={s.cellValue}>{qtyText(r.qty)}</Text>
                </View>
                <View style={s.cell}>
                  <Text style={s.cellLabel}>Net Sales in time period</Text>
                  <Text style={s.cellValue}>{rs(r.sales)}</Text>
                </View>
                <View style={s.cell}>
                  <Text style={s.cellLabel}>Net profit in time period</Text>
                  <Text style={[s.cellValue, { color: r.profit < 0 ? '#c0392b' : '#222' }]}>
                    {rs(r.profit)}
                  </Text>
                </View>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </ReportShell>
  );
}