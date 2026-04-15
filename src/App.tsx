import React, { useState, useEffect } from 'react';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  onSnapshot, 
  orderBy,
  doc,
  setDoc
} from 'firebase/firestore';
import { db, auth, signIn, logOut } from './lib/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer
} from 'recharts';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, parseISO, startOfWeek, endOfWeek } from 'date-fns';
import { 
  PlusCircle, 
  LayoutDashboard, 
  LogOut, 
  TrendingUp, 
  DollarSign, 
  Package,
  User as UserIcon,
  Gem,
  Coins,
  Calculator as CalcIcon,
  Settings as SettingsIcon,
  Scale,
  ArrowRight,
  Home,
  FileText,
  TrendingDown,
  ChevronRight,
  Save
} from 'lucide-react';
import { Toaster } from '@/components/ui/sonner';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

interface Sale {
  id: string;
  date: string;
  product: string;
  metalType: 'Gold' | 'Silver';
  goldType: 'New' | 'Old';
  weight: number;
  amount: number;
  costPrice?: number;
  paymentMethod: string;
  customerName?: string;
  userId: string;
  createdAt: string;
}

interface DailySettings {
  gold22k: number;
  gold20k: number;
  gold18k: number;
  silver: number;
  making22k: number;
  making20k: number;
  making18k: number;
  makingSilver: number;
  gst: number;
  businessName?: string;
  businessAddress?: string;
  businessPhone?: string;
  businessGstin?: string;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sales, setSales] = useState<Sale[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [activeNav, setActiveNav] = useState('home');
  const [timeFilter, setTimeFilter] = useState('daily');
  
  // Daily Settings State
  const [settings, setSettings] = useState<DailySettings>({
    gold22k: 0,
    gold20k: 0,
    gold18k: 0,
    silver: 0,
    making22k: 0,
    making20k: 0,
    making18k: 0,
    makingSilver: 0,
    gst: 3,
    businessName: '',
    businessAddress: '',
    businessPhone: '',
    businessGstin: ''
  });

  // Calculator State
  const [calcWeight, setCalcWeight] = useState('');
  const [calcType, setCalcType] = useState('22K');
  const [calcResult, setCalcResult] = useState<{
    base: number;
    making: number;
    gst: number;
    total: number;
  } | null>(null);

  const [newSale, setNewSale] = useState({ 
    date: format(new Date(), 'yyyy-MM-dd'), 
    product: '', 
    metalType: 'Gold' as 'Gold' | 'Silver',
    goldType: 'New' as 'New' | 'Old',
    weight: '',
    amount: '',
    costPrice: '',
    paymentMethod: 'Cash',
    customerName: ''
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setSales([]);
      return;
    }

    const q = query(
      collection(db, 'sales'),
      where('userId', '==', user.uid),
      orderBy('date', 'desc')
    );

    const unsubscribeSales = onSnapshot(q, (snapshot) => {
      const salesData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Sale[];
      setSales(salesData);
    }, (error) => {
      console.error("Firestore error:", error);
      toast.error("डेटा लोड करने में समस्या आई");
    });

    const unsubscribeSettings = onSnapshot(doc(db, 'settings', user.uid), (docSnap) => {
      if (docSnap.exists()) {
        setSettings(docSnap.data() as DailySettings);
      }
    });

    return () => {
      unsubscribeSales();
      unsubscribeSettings();
    };
  }, [user]);

  // Calculator Logic
  useEffect(() => {
    const weight = parseFloat(calcWeight);
    if (isNaN(weight) || weight <= 0) {
      setCalcResult(null);
      return;
    }

    let rate = 0;
    let makingRate = 0;
    let divisor = 10;
    if (calcType === '22K') {
      rate = settings.gold22k;
      makingRate = settings.making22k;
    } else if (calcType === '20K') {
      rate = settings.gold20k;
      makingRate = settings.making20k;
    } else if (calcType === '18K') {
      rate = settings.gold18k;
      makingRate = settings.making18k;
    } else if (calcType === 'Silver') {
      rate = settings.silver;
      makingRate = settings.makingSilver;
      divisor = 1; // Changed from 1000 to 1 for per-gram calculation
    }

    if (rate <= 0) {
      setCalcResult(null);
      return;
    }

    const base = weight * (rate / divisor);
    const making = base * (makingRate / 100);
    const subtotal = base + making;
    const gst = subtotal * (settings.gst / 100);
    const total = subtotal + gst;

    setCalcResult({ base, making, gst, total });
  }, [calcWeight, calcType, settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await setDoc(doc(db, 'settings', user.uid), {
        ...settings,
        updatedAt: new Date().toISOString()
      });
      toast.success("आज के रेट्स सेव हो गए!");
    } catch (error) {
      toast.error("सेटिंग्स सेव करने में समस्या आई");
    }
  };

  const handleAddSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (!newSale.product || !newSale.amount || !newSale.weight) {
      toast.error("कृपया सभी जरूरी जानकारी भरें");
      return;
    }

    try {
      setIsAdding(true);
      await addDoc(collection(db, 'sales'), {
        date: newSale.date,
        product: newSale.product,
        metalType: newSale.metalType,
        goldType: newSale.goldType,
        weight: parseFloat(newSale.weight),
        amount: parseFloat(newSale.amount),
        costPrice: newSale.costPrice ? parseFloat(newSale.costPrice) : null,
        paymentMethod: newSale.paymentMethod,
        customerName: newSale.customerName || '',
        userId: user.uid,
        createdAt: new Date().toISOString()
      });
      
      setNewSale({ 
        date: format(new Date(), 'yyyy-MM-dd'), 
        product: '', 
        metalType: 'Gold',
        goldType: 'New',
        weight: '',
        amount: '',
        costPrice: '',
        paymentMethod: 'Cash',
        customerName: ''
      });
      
      setIsDialogOpen(false);
      toast.success("बिक्री सफलतापूर्वक जोड़ दी गई");
    } catch (error) {
      console.error("Error adding sale:", error);
      toast.error("बिक्री जोड़ने में समस्या आई");
    } finally {
      setIsAdding(false);
    }
  };

  const handleSaveCalcAsSale = async () => {
    if (!user || !calcResult) return;
    
    try {
      setIsAdding(true);
      await addDoc(collection(db, 'sales'), {
        date: format(new Date(), 'yyyy-MM-dd'),
        product: `${calcType} Jewellery`,
        metalType: calcType === 'Silver' ? 'Silver' : 'Gold',
        goldType: 'New',
        weight: parseFloat(calcWeight),
        amount: calcResult.total,
        costPrice: calcResult.base, // Using base as estimated cost
        paymentMethod: 'Cash',
        customerName: 'Calculator Sale',
        userId: user.uid,
        createdAt: new Date().toISOString()
      });
      toast.success("बिक्री सेव कर ली गई!");
      setCalcWeight('');
    } catch (error) {
      toast.error("सेव करने में समस्या आई");
    } finally {
      setIsAdding(false);
    }
  };

  const todaySales = sales.filter(s => isSameDay(parseISO(s.date), new Date()));
  const todayTotal = todaySales.reduce((sum, s) => sum + s.amount, 0);
  const monthTotal = sales
    .filter(s => parseISO(s.date) >= startOfMonth(new Date()))
    .reduce((sum, s) => sum + s.amount, 0);

  const filteredSales = React.useMemo(() => {
    const now = new Date();
    if (timeFilter === 'daily') return sales.filter(s => isSameDay(parseISO(s.date), now));
    if (timeFilter === 'weekly') return sales.filter(s => parseISO(s.date) >= startOfWeek(now));
    if (timeFilter === 'monthly') return sales.filter(s => parseISO(s.date) >= startOfMonth(now));
    return sales;
  }, [sales, timeFilter]);

  const chartData = React.useMemo(() => {
    const start = startOfMonth(new Date());
    const end = endOfMonth(new Date());
    const days = eachDayOfInterval({ start, end });

    return days.map(day => {
      const daySales = sales.filter(sale => isSameDay(parseISO(sale.date), day));
      return {
        name: format(day, 'dd'),
        amount: daySales.reduce((sum, sale) => sum + sale.amount, 0)
      };
    });
  }, [sales]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-neutral-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-neutral-50 p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md text-center space-y-8"
        >
          <div className="space-y-2">
            <div className="mx-auto w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mb-4">
              <Gem className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-neutral-900">JewelDash</h1>
            <p className="text-neutral-500 text-lg">ज्वैलरी शॉप का हिसाब-किताब</p>
          </div>
          <Button onClick={signIn} size="lg" className="w-full h-12 text-lg font-medium">
            Google से लॉगिन करें
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f9fb] pb-24">
      {/* Top Rate Bar - Sticky */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-neutral-100 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
                <Gem className="w-5 h-5 text-primary" />
              </div>
              <span className="font-bold text-lg tracking-tight">JewelDash</span>
            </div>
            <div className="flex items-center gap-2">
              <Dialog>
                <DialogTrigger render={<Button variant="ghost" size="icon"><SettingsIcon className="w-5 h-5 text-neutral-400" /></Button>} />
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>आज का सेटअप (Daily Rates)</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleSaveSettings} className="space-y-4 py-4">
                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-2 p-3 bg-neutral-50 rounded-xl border border-neutral-100">
                        <Label className="text-primary font-bold">Gold 22K (10g)</Label>
                        <Input type="number" value={settings.gold22k} onChange={e => setSettings({...settings, gold22k: parseFloat(e.target.value)})} />
                        <Label className="text-[10px] text-neutral-400 uppercase">Making %</Label>
                        <Input type="number" value={settings.making22k} onChange={e => setSettings({...settings, making22k: parseFloat(e.target.value)})} />
                      </div>
                      <div className="space-y-2 p-3 bg-neutral-50 rounded-xl border border-neutral-100">
                        <Label className="text-primary font-bold">Gold 20K (10g)</Label>
                        <Input type="number" value={settings.gold20k} onChange={e => setSettings({...settings, gold20k: parseFloat(e.target.value)})} />
                        <Label className="text-[10px] text-neutral-400 uppercase">Making %</Label>
                        <Input type="number" value={settings.making20k} onChange={e => setSettings({...settings, making20k: parseFloat(e.target.value)})} />
                      </div>
                      <div className="space-y-2 p-3 bg-neutral-50 rounded-xl border border-neutral-100">
                        <Label className="text-primary font-bold">Gold 18K (10g)</Label>
                        <Input type="number" value={settings.gold18k} onChange={e => setSettings({...settings, gold18k: parseFloat(e.target.value)})} />
                        <Label className="text-[10px] text-neutral-400 uppercase">Making %</Label>
                        <Input type="number" value={settings.making18k} onChange={e => setSettings({...settings, making18k: parseFloat(e.target.value)})} />
                      </div>
                      <div className="space-y-2 p-3 bg-neutral-50 rounded-xl border border-neutral-100">
                        <Label className="text-primary font-bold">Silver (1g Rate)</Label>
                        <Input type="number" placeholder="e.g. 328" value={settings.silver} onChange={e => setSettings({...settings, silver: parseFloat(e.target.value)})} />
                        <Label className="text-[10px] text-neutral-400 uppercase">Making %</Label>
                        <Input type="number" value={settings.makingSilver} onChange={e => setSettings({...settings, makingSilver: parseFloat(e.target.value)})} />
                      </div>
                    </div>
                    <div className="p-3 bg-primary/5 rounded-xl border border-primary/10">
                      <Label className="text-primary font-bold">GST % (Global)</Label>
                      <Input type="number" value={settings.gst} onChange={e => setSettings({...settings, gst: parseFloat(e.target.value)})} />
                    </div>

                    <div className="space-y-4 pt-4 border-t">
                      <h4 className="font-bold text-sm text-neutral-400 uppercase tracking-wider">Business Profile (For Billing)</h4>
                      <div className="space-y-2">
                        <Label>Shop Name</Label>
                        <Input placeholder="जैसे: श्री ज्वेलर्स" value={settings.businessName} onChange={e => setSettings({...settings, businessName: e.target.value})} />
                      </div>
                      <div className="space-y-2">
                        <Label>Address</Label>
                        <Input placeholder="दुकान का पता" value={settings.businessAddress} onChange={e => setSettings({...settings, businessAddress: e.target.value})} />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Phone</Label>
                          <Input placeholder="मोबाइल नंबर" value={settings.businessPhone} onChange={e => setSettings({...settings, businessPhone: e.target.value})} />
                        </div>
                        <div className="space-y-2">
                          <Label>GSTIN</Label>
                          <Input placeholder="GST नंबर" value={settings.businessGstin} onChange={e => setSettings({...settings, businessGstin: e.target.value})} />
                        </div>
                      </div>
                    </div>

                    <Button type="submit" className="w-full h-12 bg-primary text-white font-bold rounded-xl">सेव करें</Button>
                  </form>
                </DialogContent>
              </Dialog>
              <Button variant="ghost" size="icon" onClick={logOut}><LogOut className="w-5 h-5 text-neutral-400" /></Button>
            </div>
          </div>
          
          <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
            <div className="flex-shrink-0 bg-white border border-neutral-100 px-3 py-2 rounded-xl shadow-sm min-w-[100px]">
              <p className="text-[10px] text-neutral-400 font-medium uppercase">22K Gold</p>
              <div className="flex items-center gap-1">
                <span className="font-bold text-sm">₹{settings.gold22k}</span>
                <TrendingUp className="w-3 h-3 text-green-500" />
              </div>
            </div>
            <div className="flex-shrink-0 bg-white border border-neutral-100 px-3 py-2 rounded-xl shadow-sm min-w-[100px]">
              <p className="text-[10px] text-neutral-400 font-medium uppercase">20K Gold</p>
              <div className="flex items-center gap-1">
                <span className="font-bold text-sm">₹{settings.gold20k}</span>
                <TrendingDown className="w-3 h-3 text-red-500" />
              </div>
            </div>
            <div className="flex-shrink-0 bg-white border border-neutral-100 px-3 py-2 rounded-xl shadow-sm min-w-[100px]">
              <p className="text-[10px] text-neutral-400 font-medium uppercase">18K Gold</p>
              <div className="flex items-center gap-1">
                <span className="font-bold text-sm">₹{settings.gold18k}</span>
                <TrendingUp className="w-3 h-3 text-green-500" />
              </div>
            </div>
            <div className="flex-shrink-0 bg-white border border-neutral-100 px-3 py-2 rounded-xl shadow-sm min-w-[100px]">
              <p className="text-[10px] text-neutral-400 font-medium uppercase">Silver (1g)</p>
              <div className="flex items-center gap-1">
                <span className="font-bold text-sm">₹{settings.silver}</span>
                <TrendingUp className="w-3 h-3 text-green-500" />
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        <AnimatePresence mode="wait">
          {activeNav === 'home' && (
            <motion.div 
              key="home"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              {/* Calculator Section */}
              <Card className="border-none shadow-lg bg-white overflow-hidden rounded-2xl">
                <div className="bg-primary p-4 text-white flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalcIcon className="w-5 h-5" />
                    <h3 className="font-bold">कीमत निकालो (Calculator)</h3>
                  </div>
                  <div className="text-[10px] bg-white/20 px-2 py-1 rounded-full">INSTANT</div>
                </div>
                <CardContent className="p-6 space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label className="text-neutral-500 font-medium">वजन (Weight in Grams)</Label>
                        <Input 
                          type="number" 
                          placeholder="0.000" 
                          className="text-2xl h-14 font-bold border-neutral-100 focus:ring-primary"
                          value={calcWeight}
                          onChange={(e) => setCalcWeight(e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-neutral-500 font-medium">टाइप (Metal Type)</Label>
                        <Tabs value={calcType} onValueChange={setCalcType} className="w-full">
                          <TabsList className="grid w-full grid-cols-4 h-11 bg-neutral-50 p-1">
                            <TabsTrigger value="22K" className="text-xs">22K</TabsTrigger>
                            <TabsTrigger value="20K" className="text-xs">20K</TabsTrigger>
                            <TabsTrigger value="18K" className="text-xs">18K</TabsTrigger>
                            <TabsTrigger value="Silver" className="text-xs">Silver</TabsTrigger>
                          </TabsList>
                        </Tabs>
                      </div>
                    </div>

                    <div className="bg-neutral-50 rounded-2xl p-5 border border-neutral-100 flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex justify-between text-xs text-neutral-400">
                          <span>मेकिंग: {
                            calcType === '22K' ? settings.making22k :
                            calcType === '20K' ? settings.making20k :
                            calcType === '18K' ? settings.making18k : settings.makingSilver
                          }%</span>
                          <span>GST: {settings.gst}%</span>
                        </div>
                        <div className="text-neutral-500 text-sm">कुल कीमत (Total Price)</div>
                      </div>
                      <div className="mt-4">
                        <div className="text-4xl font-black text-primary">
                          ₹{calcResult ? calcResult.total.toLocaleString('en-IN', { maximumFractionDigits: 0 }) : '0'}
                        </div>
                        {calcResult && (
                          <div className="text-[10px] text-neutral-400 mt-1">
                            Base: ₹{calcResult.base.toLocaleString('en-IN')} (₹{(
                              calcType === 'Silver' ? settings.silver : 
                              (calcType === '22K' ? settings.gold22k : 
                               calcType === '20K' ? settings.gold20k : settings.gold18k) / 10
                            ).toFixed(2)}/g) + Making + GST
                          </div>
                        )}
                      </div>
                      <Button 
                        onClick={handleSaveCalcAsSale}
                        disabled={!calcResult || isAdding}
                        className="w-full mt-4 h-11 bg-primary hover:bg-primary/90 text-white font-bold rounded-xl gap-2"
                      >
                        <Save className="w-4 h-4" /> बिक्री सेव करें
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Performance Section */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-lg">परफॉरमेंस (Performance)</h3>
                  <div className="flex bg-white p-1 rounded-lg border border-neutral-100 shadow-sm overflow-x-auto no-scrollbar max-w-[200px]">
                    {['daily', 'weekly', 'monthly'].map((f) => (
                      <button
                        key={f}
                        onClick={() => setTimeFilter(f)}
                        className={`px-3 py-1 text-[10px] font-bold uppercase rounded-md transition-all ${
                          timeFilter === f ? 'bg-primary text-white shadow-sm' : 'text-neutral-400'
                        }`}
                      >
                        {f === 'daily' ? 'डेली' : f === 'weekly' ? 'साप्ताहिक' : 'मासिक'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <Card className="border-none shadow-sm bg-white p-4 rounded-2xl">
                    <p className="text-[10px] text-neutral-400 font-bold uppercase mb-1">आज की कमाई</p>
                    <div className="text-xl font-black text-neutral-900">₹{todayTotal.toLocaleString('en-IN')}</div>
                  </Card>
                  <Card className="border-none shadow-sm bg-white p-4 rounded-2xl">
                    <p className="text-[10px] text-neutral-400 font-bold uppercase mb-1">इस महीने</p>
                    <div className="text-xl font-black text-neutral-900">₹{monthTotal.toLocaleString('en-IN')}</div>
                  </Card>
                </div>

                <Card className="border-none shadow-sm bg-white p-4 rounded-2xl h-[180px]">
                   <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData.slice(-7)}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#ccc' }} />
                      <Tooltip 
                        cursor={{ fill: '#f8f9fb' }}
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', fontSize: '10px' }}
                      />
                      <Bar dataKey="amount" fill="#d4af37" radius={[4, 4, 0, 0]} barSize={20} />
                    </BarChart>
                  </ResponsiveContainer>
                </Card>
              </div>
            </motion.div>
          )}

          {activeNav === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">बिक्री का इतिहास</h2>
                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                  <DialogTrigger render={<Button size="sm" className="gap-1 rounded-xl"><PlusCircle className="w-4 h-4" /> जोड़ें</Button>} />
                  <DialogContent>
                    <DialogHeader><DialogTitle>नई बिक्री</DialogTitle></DialogHeader>
                    <form onSubmit={handleAddSale} className="space-y-4">
                      <Input placeholder="प्रोडक्ट" value={newSale.product} onChange={e => setNewSale({...newSale, product: e.target.value})} />
                      <div className="grid grid-cols-2 gap-4">
                        <Input type="number" placeholder="वजन" value={newSale.weight} onChange={e => setNewSale({...newSale, weight: e.target.value})} />
                        <Input type="number" placeholder="रकम" value={newSale.amount} onChange={e => setNewSale({...newSale, amount: e.target.value})} />
                      </div>
                      <Button type="submit" className="w-full" disabled={isAdding}>सेव करें</Button>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>

              <div className="space-y-4">
                {sales.map((sale) => (
                  <Card key={sale.id} className="border-none shadow-sm bg-white p-4 rounded-2xl flex items-center justify-between group">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${sale.metalType === 'Gold' ? 'bg-amber-50 text-amber-600' : 'bg-slate-50 text-slate-600'}`}>
                        {sale.metalType === 'Gold' ? <Gem className="w-5 h-5" /> : <Coins className="w-5 h-5" />}
                      </div>
                      <div>
                        <p className="font-bold text-sm">{sale.product}</p>
                        <p className="text-[10px] text-neutral-400">{format(parseISO(sale.date), 'dd MMM')} • {sale.weight}g</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-sm">₹{sale.amount.toLocaleString('en-IN')}</p>
                      <p className="text-[10px] text-neutral-400">{sale.paymentMethod}</p>
                    </div>
                  </Card>
                ))}
              </div>
            </motion.div>
          )}

          {activeNav === 'bill' && (
            <motion.div 
              key="bill"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">बिलिंग (Billing)</h2>
                <Button variant="outline" size="sm" className="gap-2 rounded-xl" onClick={() => window.print()}>
                  <FileText className="w-4 h-4" /> प्रिंट करें
                </Button>
              </div>

              <Card className="border-none shadow-sm bg-white p-0 rounded-3xl overflow-hidden max-w-md mx-auto print:shadow-none print:max-w-none">
                <div className="bg-primary p-6 text-white text-center">
                  <h3 className="text-2xl font-black uppercase tracking-tighter">{settings.businessName || 'Your Shop Name'}</h3>
                  <p className="text-xs opacity-80 mt-1">{settings.businessAddress || 'Shop Address'}</p>
                  <p className="text-xs opacity-80">Tel: {settings.businessPhone || 'Phone Number'}</p>
                </div>
                
                <CardContent className="p-6 space-y-6">
                  <div className="flex justify-between items-end border-b pb-4 border-neutral-100">
                    <div>
                      <p className="text-[10px] text-neutral-400 uppercase font-bold">Invoice To</p>
                      <p className="font-bold">Cash Customer</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-neutral-400 uppercase font-bold">Date</p>
                      <p className="font-bold text-xs">{format(new Date(), 'dd-MM-yyyy')}</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex justify-between text-sm font-bold border-b border-neutral-50 pb-2">
                      <span>Item Description</span>
                      <span>Amount</span>
                    </div>
                    {sales.slice(0, 1).map((sale) => (
                      <div key={sale.id} className="flex justify-between text-sm">
                        <div className="flex flex-col">
                          <span className="font-medium">{sale.product}</span>
                          <span className="text-[10px] text-neutral-400">{sale.weight}g • {sale.metalType}</span>
                        </div>
                        <span className="font-bold">₹{sale.amount.toLocaleString('en-IN')}</span>
                      </div>
                    ))}
                    {sales.length === 0 && (
                      <div className="text-center py-4 text-neutral-300 text-xs italic">
                        हाल की कोई बिक्री नहीं मिली।
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 pt-4 border-t border-neutral-100">
                    <div className="flex justify-between text-xs text-neutral-500">
                      <span>Subtotal</span>
                      <span>₹{(sales[0]?.amount / (1 + settings.gst/100) || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                    </div>
                    <div className="flex justify-between text-xs text-neutral-500">
                      <span>GST ({settings.gst}%)</span>
                      <span>₹{(sales[0]?.amount - (sales[0]?.amount / (1 + settings.gst/100)) || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                    </div>
                    <div className="flex justify-between items-center pt-2">
                      <span className="font-black text-lg">TOTAL</span>
                      <span className="font-black text-2xl text-primary">₹{(sales[0]?.amount || 0).toLocaleString('en-IN')}</span>
                    </div>
                  </div>

                  <div className="pt-6 text-center space-y-4">
                    <div className="text-[10px] text-neutral-400">
                      GSTIN: {settings.businessGstin || 'N/A'}
                    </div>
                    <div className="p-3 bg-neutral-50 rounded-xl border border-dashed border-neutral-200">
                      <p className="text-[10px] font-bold text-neutral-500">Thank you for your visit!</p>
                    </div>
                    <Button className="w-full h-11 bg-green-500 hover:bg-green-600 text-white font-bold rounded-xl gap-2">
                      <ArrowRight className="w-4 h-4" /> WhatsApp पर भेजें
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 bg-white/80 backdrop-blur-lg border-t border-neutral-100 px-6 py-3 flex items-center justify-between shadow-[0_-4px_12px_rgba(0,0,0,0.03)]">
        <button 
          onClick={() => setActiveNav('home')}
          className={`flex flex-col items-center gap-1 transition-all ${activeNav === 'home' ? 'text-primary' : 'text-neutral-400'}`}
        >
          <Home className={`w-6 h-6 ${activeNav === 'home' ? 'fill-primary/10' : ''}`} />
          <span className="text-[10px] font-bold">Home</span>
        </button>
        <button 
          onClick={() => setActiveNav('dashboard')}
          className={`flex flex-col items-center gap-1 transition-all ${activeNav === 'dashboard' ? 'text-primary' : 'text-neutral-400'}`}
        >
          <LayoutDashboard className={`w-6 h-6 ${activeNav === 'dashboard' ? 'fill-primary/10' : ''}`} />
          <span className="text-[10px] font-bold">Dashboard</span>
        </button>
        <button 
          onClick={() => setActiveNav('bill')}
          className={`flex flex-col items-center gap-1 transition-all ${activeNav === 'bill' ? 'text-primary' : 'text-neutral-400'}`}
        >
          <FileText className={`w-6 h-6 ${activeNav === 'bill' ? 'fill-primary/10' : ''}`} />
          <span className="text-[10px] font-bold">Bill</span>
        </button>
      </nav>

      <Toaster position="top-center" />
    </div>
  );
}
