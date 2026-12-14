import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, ShoppingCart, Plus, X, ChevronLeft, ChevronRight, Download, MapPin, Mail, Phone, ChevronDown } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import arrowSimple from '@/assets/arrow-simple.webp';
import { Button } from '@/components/ui/button';
import { ImageViewer } from '@/components/ui/image-viewer';
import { OrderDialog } from '@/components/ui/order-dialog';
import { useCart } from '@/contexts/CartContext';
import { useToast } from '@/hooks/use-toast';
import { useAutoGeneratePDF } from '@/hooks/useAutoGeneratePDF';
import { Helmet } from 'react-helmet-async';
interface FilterOption {
  name: string;
  options: string[];
}
interface Category {
  id: string;
  name: string;
  subtitle: string | null;
  allow_cart: boolean;
  created_at: string;
  filters?: FilterOption[] | string[];
}
interface CatalogItem {
  id: string;
  title: string;
  image_url: string;
  price: string | null;
  category_id: string;
  created_at: string;
  display_order?: number;
  filter_tags?: any;
}

// Helper to normalize filters to new format
const normalizeFilters = (filters: any): FilterOption[] => {
  if (!filters || !Array.isArray(filters)) return [];
  if (filters.length > 0 && typeof filters[0] === 'string') {
    return filters.map((name: string) => ({
      name,
      options: []
    }));
  }
  return filters as FilterOption[];
};
const Catalog = () => {
  const [searchParams] = useSearchParams();
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedFilters, setSelectedFilters] = useState<Record<string, string>>({});
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [imageViewerOpen, setImageViewerOpen] = useState(false);
  const [orderDialogOpen, setOrderDialogOpen] = useState(false);
  const [currentImageItem, setCurrentImageItem] = useState<CatalogItem | null>(null);
  const [currentOrderItem, setCurrentOrderItem] = useState<CatalogItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [contactForm, setContactForm] = useState({
    name: '',
    phone: '',
    email: '',
    message: ''
  });
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const {
    addToCart,
    getTotalItems
  } = useCart();
  const {
    toast
  } = useToast();
  const navigate = useNavigate();
  const openGoogleMaps = () => {
    const address = 'שערי תשובה 14, מודיעין עילית';
    const encodedAddress = encodeURIComponent(address);
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`;
    window.open(mapsUrl, '_blank');
  };
  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name || !contactForm.phone || !contactForm.email || !contactForm.message) {
      toast({
        title: "שגיאה",
        description: "אנא מלא את כל השדות",
        variant: "destructive"
      });
      return;
    }

    if (!privacyAccepted) {
      toast({
        title: "שגיאה",
        description: "יש לאשר את מדיניות הפרטיות",
        variant: "destructive"
      });
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(contactForm.email)) {
      toast({
        title: "שגיאה",
        description: "אנא הזן כתובת מייל תקינה",
        variant: "destructive"
      });
      return;
    }
    setIsSubmitting(true);
    try {
      const response = await supabase.functions.invoke('send-contact', {
        body: {
          name: contactForm.name,
          phone: contactForm.phone,
          email: contactForm.email,
          message: contactForm.message
        }
      });

      if (response.error) {
        throw new Error(response.error.message || "שגיאה בשליחת ההודעה");
      }

      toast({
        title: "ההודעה נשלחה בהצלחה",
        description: "ניצור איתך קשר בהקדם"
      });
      setContactForm({
        name: '',
        phone: '',
        email: '',
        message: ''
      });
    } catch (error: any) {
      console.error("Error sending contact form:", error);
      toast({
        title: "שגיאה בשליחת ההודעה",
        description: "אנא נסה שוב מאוחר יותר",
        variant: "destructive"
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Auto-generate HTML catalog when changes occur
  useAutoGeneratePDF();
  const clickCount = useRef(0);
  const clickTimer = useRef<NodeJS.Timeout | null>(null);
  const handleDownloadCatalog = async () => {
    try {
      toast({
        title: "מוריד קטלוג",
        description: "הקטלוג יורד כעת..."
      });

      // Get the PDF file URL
      const {
        data
      } = supabase.storage.from('catalog-pdfs').getPublicUrl('catalog-download.pdf');
      if (data?.publicUrl) {
        // Fetch the file as blob to force download
        const response = await fetch(data.publicUrl);
        if (!response.ok) {
          toast({
            title: "שגיאה",
            description: "קובץ הקטלוג לא נמצא. אנא פנה למנהל האתר.",
            variant: "destructive"
          });
          return;
        }
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);

        // Download the PDF
        const link = document.createElement('a');
        link.href = url;
        link.download = 'קטלוג בוקט.pdf';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        toast({
          title: "הורדת קטלוג",
          description: "הקטלוג הורד בהצלחה"
        });
      } else {
        throw new Error('No catalog URL available');
      }
    } catch (error) {
      console.error('Error downloading catalog:', error);
      toast({
        title: "שגיאה",
        description: "שגיאה בהורדת הקטלוג",
        variant: "destructive"
      });
    }
  };
  const handleLogoClick = () => {
    clickCount.current += 1;
    if (clickTimer.current) {
      clearTimeout(clickTimer.current);
    }
    clickTimer.current = setTimeout(() => {
      if (clickCount.current >= 3) {
        navigate('/admin');
      } else {
        navigate('/');
      }
      clickCount.current = 0;
    }, 400);
  };
  const {
    data: categories = []
  } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const {
        data,
        error
      } = await supabase.from('categories').select('*').order('created_at', {
        ascending: true
      });
      if (error) throw error;
      return data || [];
    }
  });

  // Set category from URL param when categories are loaded
  useEffect(() => {
    if (categories.length > 0) {
      const categoryParam = searchParams.get('category');
      if (categoryParam) {
        // Find category by name
        const matchingCategory = categories.find(c => c.name === categoryParam);
        if (matchingCategory) {
          setSelectedCategory(matchingCategory.id);
        }
      } else if (selectedCategory === '') {
        // Keep "all" selected if no param
      }
    }
  }, [categories, searchParams]);
  const {
    data: items = []
  } = useQuery({
    queryKey: ['catalog-items', 'categories'],
    queryFn: async () => {
      const {
        data,
        error
      } = await supabase.from('catalog_items').select('*');
      if (error) throw error;
      return data || [];
    }
  });

  // Sort items by category order and title number
  const sortedItems = items.sort((a, b) => {
    const categoryIndexA = categories.findIndex(cat => cat.id === a.category_id);
    const categoryIndexB = categories.findIndex(cat => cat.id === b.category_id);

    // If categories are the same, sort by title number
    if (categoryIndexA === categoryIndexB) {
      // Extract numeric part from title (e.g., "101" -> 101)
      const numA = parseInt(a.title.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.title.replace(/\D/g, ''), 10) || 0;
      return numA - numB;
    }

    // Sort by category order
    return categoryIndexA - categoryIndexB;
  });

  // Get available filters for selected category
  const availableFilters = selectedCategory ? normalizeFilters(categories.find(c => c.id === selectedCategory)?.filters) : [];

  // Filter items by category and then by selected filter options
  const filteredItems = (() => {
    let items = selectedCategory ? sortedItems.filter(item => item.category_id === selectedCategory) : sortedItems;

    // Apply all selected filters
    if (selectedCategory && Object.keys(selectedFilters).length > 0) {
      items = items.filter(item => {
        const itemTags = item.filter_tags || {};
        return Object.entries(selectedFilters).every(([filterName, option]) => {
          return itemTags[filterName] === option;
        });
      });
    }
    return items;
  })();
  const handleAddToCart = (item: CatalogItem) => {
    addToCart({
      id: item.id,
      title: item.title,
      image_url: item.image_url,
      price: item.price || '',
      category_id: item.category_id
    });
    toast({
      title: "נוסף לעגלה",
      description: `${item.title} נוסף לסל המוצרים`
    });
  };
  // The dialogs have no Radix trigger, so remember which button opened them
  // and return keyboard focus to it when they close.
  const imageTriggerRef = useRef<HTMLElement | null>(null);
  const orderTriggerRef = useRef<HTMLElement | null>(null);
  const restoreFocus = (ref: React.MutableRefObject<HTMLElement | null>) => {
    const el = ref.current;
    if (el && el.isConnected) setTimeout(() => el.focus({ preventScroll: true }), 0);
  };
  const handleImageClick = (item: CatalogItem, e?: React.MouseEvent<HTMLElement>) => {
    if (e) imageTriggerRef.current = e.currentTarget;
    setCurrentImageItem(item);
    setImageViewerOpen(true);
  };
  const handleOrderClick = (item: CatalogItem, e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation(); // Prevent opening image viewer
    orderTriggerRef.current = e.currentTarget;
    setCurrentOrderItem(item);
    setOrderDialogOpen(true);
    // Trigger the popup configured for the quick-order page, if any
    window.dispatchEvent(new CustomEvent('site-popup:show', { detail: '/order' }));
  };
  const handlePreviousImage = () => {
    if (!currentImageItem) return;
    const currentIndex = filteredItems.findIndex(item => item.id === currentImageItem.id);
    if (currentIndex > 0) {
      setCurrentImageItem(filteredItems[currentIndex - 1]);
    }
  };
  const handleNextImage = () => {
    if (!currentImageItem) return;
    const currentIndex = filteredItems.findIndex(item => item.id === currentImageItem.id);
    if (currentIndex < filteredItems.length - 1) {
      setCurrentImageItem(filteredItems[currentIndex + 1]);
    }
  };
  const selectedCategoryData = categories.find(cat => cat.id === selectedCategory);
  const getCategoryByItem = (item: CatalogItem) => {
    return categories.find(cat => cat.id === item.category_id);
  };
  return <div className="min-h-screen" style={{
    backgroundColor: '#F8FBF4'
  }} id="catalog-page">
      <Helmet>
        <title>קטלוג זרי כלה ועיצוב אירועים | בוקט</title>
        <meta name="description" content="קטלוג בוקט: זרי כלה, זרי אירוסין, חופות, כסאות כלה ועיצובי אירועים מהודרים בהתאמה אישית." />
        <link rel="canonical" href="https://bouquet-flowers.co.il/catalog" />
        <meta property="og:title" content="קטלוג זרי כלה ועיצוב אירועים | בוקט" />
        <meta property="og:description" content="זרי כלה, זרי אירוסין, חופות, כסאות כלה ועיצובי אירועים בהתאמה אישית." />
        <meta property="og:url" content="https://bouquet-flowers.co.il/catalog" />
      </Helmet>
      {/* Hero Section with Background Image */}
      <div className="relative min-h-[70vh] bg-cover md:bg-contain bg-top bg-no-repeat" style={{
      backgroundImage: `url('/lovable-uploads/catalog-hero-bg.webp')`
    }}>
        {/* White Cloud Gradient Overlay - only bottom fifth (20%) */}
        <div className="absolute inset-0" style={{
        background: `
                 radial-gradient(ellipse 120% 25% at 50% 92%, #F8FBF4 0%, rgba(248,251,244,0.95) 20%, rgba(248,251,244,0.85) 40%, rgba(248,251,244,0.6) 60%, rgba(248,251,244,0.3) 80%, transparent 100%),
                 radial-gradient(ellipse 90% 20% at 30% 90%, rgba(248,251,244,0.8) 0%, transparent 70%),
                 radial-gradient(ellipse 100% 22% at 70% 94%, rgba(248,251,244,0.7) 0%, transparent 75%)
               `,
        filter: 'blur(35px)'
      }} />
        
        {/* Multiple smooth transition layers for seamless blend */}
        <div className="absolute inset-0" style={{
        background: `
                 linear-gradient(to bottom, 
                   transparent 0%, 
                   transparent 72%, 
                   rgba(248,251,244,0.1) 76%,
                   rgba(248,251,244,0.25) 80%,
                   rgba(248,251,244,0.45) 84%,
                   rgba(248,251,244,0.65) 88%,
                   rgba(248,251,244,0.85) 92%,
                   rgba(248,251,244,0.95) 96%,
                   #F8FBF4 100%
                 )
               `,
        filter: 'blur(25px)'
      }} />
        
        {/* Additional ultra-soft blend layer */}
        <div className="absolute inset-0" style={{
        background: `
                 linear-gradient(to bottom, 
                   transparent 0%, 
                   transparent 78%, 
                   rgba(248,251,244,0.3) 85%,
                   rgba(248,251,244,0.7) 92%,
                   #F8FBF4 100%
                 )
               `,
        filter: 'blur(40px)'
      }} />
        
         {/* Final solid bottom section */}
        <div className="absolute inset-0" style={{
        background: 'linear-gradient(to bottom, transparent 0%, transparent 92%, rgba(248,251,244,0.5) 95%, #F8FBF4 100%)'
      }} />
        
        {/* Logo - Top Left */}
        <div className="absolute top-8 left-8 z-20">
          <div className="bg-white/80 backdrop-blur-sm rounded-t-[3rem] p-3 mx-px my-0 px-px py-[3px] shadow-lg">
            <img src="/lovable-uploads/a426acbf-1250-4310-96a5-a86f391bac0f.png" alt="בוקט לוגו" width="476" height="726" fetchPriority="high" loading="eager" decoding="async" className="h-32 w-auto cursor-pointer hover:opacity-80 transition-opacity contrast-125 brightness-110" onClick={handleLogoClick} />
          </div>
        </div>

        {/* Title Container - positioned on the image */}
        <div className="absolute top-[35%] md:top-[42%] left-1/2 -translate-x-1/2 z-10 text-center px-4 w-full">
          {/* Title with Layered Effect - Hebrew in front, English in back */}
          <div className="relative mb-4 md:mb-4 h-[100px] md:h-auto flex items-center justify-center">
            {/* English Background Text - much bigger, thinner font */}
            <span aria-hidden="true" className="font-allura text-[80px] md:text-[260px] font-light text-gray-400/50 leading-none select-none block" style={{
            transform: 'translate(15px, -10px)'
          }}>
              Catalog
            </span>
            {/* Hebrew Front Text - smaller relative to English */}
            <h1 className="font-synopsis text-[50px] md:text-[110px] font-bold text-[#314020] absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 leading-none" style={{
            textShadow: '3px 3px 6px rgba(0,0,0,0.2)'
          }}>
              קטלוג
            </h1>
          </div>
        </div>
      </div>

      {/* Description Text - positioned on the white transition area, outside the hero */}
      <div className="text-center px-4 -mt-8 md:-mt-4 mb-8 relative z-10" style={{
      backgroundColor: '#F8FBF4'
    }}>
        <div className="text-gray-800 text-sm md:text-lg space-y-1 pt-4">
          <p className="font-ploni-aaa font-semibold">כל זר נולד מתוך שיחה תיאום ציפיות, הבנה, השראה וחיבור...</p>
          <p className="font-ploni-aaa font-light">בקטלוג שלנו תגלו זרים מרהיבים עיצובים מוקפדים</p>
          <p className="font-ploni-aaa font-light">גללו, התרשמו, ותנו לעצמכם להנות מכל הטוב הזה</p>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Category Filter */}
        <div className="mb-4 mt-12">
          <div className="flex flex-wrap justify-center gap-3">
            <Button onClick={() => {
            console.log('Selecting all categories');
            setSelectedCategory('');
            setSelectedFilters({});
          }} className={`${selectedCategory === '' ? 'bg-[#4a6b4a] shadow-[0_0_20px_rgba(49,64,32,0.7)]' : 'bg-[#314020]'} hover:bg-[#4a6b4a] text-white rounded-full px-6 py-2 shadow-lg hover:shadow-[0_0_20px_rgba(49,64,32,0.7)] transition-all duration-300 font-synopsis text-base font-bold`}>
              הכל
            </Button>
            {categories.map(category => <Button key={category.id} onClick={() => {
            console.log('Selecting category:', category.name, category.id);
            setSelectedCategory(category.id);
            setSelectedFilters({});
          }} className={`${selectedCategory === category.id ? 'bg-[#4a6b4a] shadow-[0_0_20px_rgba(49,64,32,0.7)]' : 'bg-[#314020]'} hover:bg-[#4a6b4a] text-white rounded-full px-6 py-2 shadow-lg hover:shadow-[0_0_20px_rgba(49,64,32,0.7)] transition-all duration-300 font-synopsis text-base font-bold`}>
                {category.name}
              </Button>)}
          </div>
        </div>

        {/* Filter Dropdowns - only show when category is selected and has filters */}
        {selectedCategory && availableFilters.length > 0 && <div className="mb-6">
            <div className="flex flex-wrap justify-start gap-3">
              {availableFilters.map(filter => {
            const isOpen = openDropdown === filter.name;
            const selectedOption = selectedFilters[filter.name];
            return <div key={filter.name} className="relative">
                    <button onClick={() => setOpenDropdown(isOpen ? null : filter.name)} className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm font-ploni-aaa transition-all duration-200 bg-white ${selectedOption ? 'text-[#314020] shadow-sm' : 'text-gray-600 hover:text-[#314020]'}`}>
                      <span>{selectedOption || filter.name}</span>
                      <ChevronDown className={`h-3 w-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} strokeWidth={1} />
                    </button>
                    
                    {/* Dropdown Menu */}
                    {isOpen && <div className="absolute top-full mt-1 right-0 bg-white border border-gray-200 rounded-lg shadow-lg z-50 min-w-[150px]">
                        {/* Clear option */}
                        {selectedOption && <button onClick={() => {
                  setSelectedFilters(prev => {
                    const newFilters = {
                      ...prev
                    };
                    delete newFilters[filter.name];
                    return newFilters;
                  });
                  setOpenDropdown(null);
                }} className="w-full text-right px-4 py-2 text-sm text-gray-500 hover:bg-gray-100 border-b">
                            הכל
                          </button>}
                        {filter.options.map(option => <button key={option} onClick={() => {
                  setSelectedFilters(prev => ({
                    ...prev,
                    [filter.name]: option
                  }));
                  setOpenDropdown(null);
                }} className={`w-full text-right px-4 py-2 text-sm hover:bg-gray-100 ${selectedOption === option ? 'bg-gray-50 text-[#314020] font-medium' : 'text-gray-700'}`}>
                            {option}
                          </button>)}
                      </div>}
                  </div>;
          })}
            </div>
          </div>}

        {/* Items Grid */}
        <div className="space-y-12">
          {selectedCategory === '' ? (/* Show all categories with their items */
        categories.map(category => {
          const categoryItems = sortedItems.filter(item => item.category_id === category.id);
          if (categoryItems.length === 0) return null;
          return <div key={category.id} className="space-y-8">
                  <div className="text-center">
                    <h2 className="text-2xl font-ploni-aaa font-black text-gray-800">{category.name}</h2>
                    {category.subtitle && <p className="text-gray-600 mt-1 font-ploni-aaa font-light">{category.subtitle}</p>}
                  </div>
                  
                  <div className="flex flex-wrap justify-center gap-4">
                    {categoryItems.map(item => {
                return <div key={item.id} className="group relative bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-all duration-300 hover:scale-105 cursor-pointer" style={{
                  width: '350px',
                  height: '350px'
                }}>
                            <div className="w-full h-full overflow-hidden relative">
                              <button type="button" onClick={e => handleImageClick(item, e)} aria-label={item.title ? `הגדלת תמונה, דגם ${item.title}` : 'הגדלת תמונה'} className="peer block w-full h-full p-0 m-0 border-0 bg-transparent text-start cursor-pointer focus:outline-none">
                              <img src={item.image_url} alt="" loading="lazy" decoding="async" className="block w-full h-full object-cover transition-opacity duration-300" onLoad={(e) => e.currentTarget.style.opacity = '1'} style={{ opacity: 0 }} />
                              
                               {/* Model name overlay - always visible */}
                              <span className="block absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-transparent">
                                {item.title && <span className="block p-4">
                                    <span className="block text-white text-base font-synopsis font-light">דגם {item.title}</span>
                                  </span>}
                              </span>
                              </button>
                              
                               {/* Bottom overlay with price and button */}
                              {category.allow_cart && <button type="button" onClick={e => handleOrderClick(item, e)} className="absolute bottom-0 left-0 right-0 text-white flex items-center px-4 py-2 cursor-pointer bg-[#314020] hover:bg-[#4a6b4a] transition-colors duration-300 w-full m-0 border-0 focus:outline-none focus-visible:shadow-[inset_0_0_0_3px_#ffffff]">
                                  {item.price && <>
                                      <span className="text-xl font-ploni-aaa font-bold">{item.price} ש״ח</span>
                                      <span aria-hidden="true" className="block h-6 w-px bg-white/40 mx-3"></span>
                                    </>}
                                  <span className="flex items-center gap-3 mr-auto">
                                    <span className="text-xl font-synopsis font-medium">להזמנה מהירה</span>
                                    {item.title && <span className="sr-only">דגם {item.title}</span>}
                                    <img src={arrowSimple} alt="" className="h-7 w-7" />
                                  </span>
                                </button>}
                                {/* Keyboard focus indicator for the enlarge-image button */}
                                <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-lg opacity-0 peer-focus-visible:opacity-100 shadow-[inset_0_0_0_3px_#314020,inset_0_0_0_6px_#ffffff]"></span>
                            </div>
                          </div>;
              })}
                  </div>
                </div>;
        })) : (/* Show single category items - filtered by selected filter if any */
        (() => {
          const selectedCategoryData = categories.find(c => c.id === selectedCategory);
          return <div className="space-y-8">
                  <div className="flex flex-wrap justify-center gap-4">
                    {filteredItems.map(item => {
                return <div key={item.id} className="group relative bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-all duration-300 hover:scale-105 cursor-pointer" style={{
                  width: '350px',
                  height: '350px'
                }}>
                            <div className="w-full h-full overflow-hidden relative">
                              <button type="button" onClick={e => handleImageClick(item, e)} aria-label={item.title ? `הגדלת תמונה, דגם ${item.title}` : 'הגדלת תמונה'} className="peer block w-full h-full p-0 m-0 border-0 bg-transparent text-start cursor-pointer focus:outline-none">
                              <img src={item.image_url} alt="" loading="lazy" decoding="async" className="block w-full h-full object-cover transition-opacity duration-300" onLoad={(e) => e.currentTarget.style.opacity = '1'} style={{ opacity: 0 }} />
                              
                              {/* Model name overlay - always visible */}
                              <span className="block absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-transparent">
                                {item.title && <span className="block p-4">
                                    <span className="block text-white text-base font-synopsis font-light">דגם {item.title}</span>
                                  </span>}
                              </span>
                              </button>
                              
                               {/* Bottom overlay with price and button */}
                              {selectedCategoryData?.allow_cart && <button type="button" onClick={e => handleOrderClick(item, e)} className="absolute bottom-0 left-0 right-0 bg-[#314020] text-white flex items-center px-4 py-2 cursor-pointer hover:bg-[#4a6b4a] transition-colors duration-300 w-full m-0 border-0 focus:outline-none focus-visible:shadow-[inset_0_0_0_3px_#ffffff]">
                                  {item.price && <>
                                      <span className="text-xl font-ploni-aaa font-bold">{item.price} ש״ח</span>
                                      <span aria-hidden="true" className="block h-6 w-px bg-white/40 mx-3"></span>
                                    </>}
                                  <span className="flex items-center gap-3 mr-auto">
                                    <span className="text-xl font-synopsis font-medium">להזמנה מהירה</span>
                                    {item.title && <span className="sr-only">דגם {item.title}</span>}
                                    <img src={arrowSimple} alt="" className="h-7 w-7" />
                                  </span>
                                </button>}
                                {/* Keyboard focus indicator for the enlarge-image button */}
                                <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-lg opacity-0 peer-focus-visible:opacity-100 shadow-[inset_0_0_0_3px_#314020,inset_0_0_0_6px_#ffffff]"></span>
                            </div>
                          </div>;
              })}
                  </div>
                </div>;
        })())}
        </div>

        {filteredItems.length === 0 && <div className="text-center py-12">
            <p className="text-gray-500 text-lg font-ploni-aaa font-light">אין פריטים בקטגוריה זו</p>
          </div>}

        {/* Image Viewer Modal */}
        <ImageViewer isOpen={imageViewerOpen} onClose={() => { setImageViewerOpen(false); restoreFocus(imageTriggerRef); }} currentItem={currentImageItem} items={filteredItems} onPrevious={handlePreviousImage} onNext={handleNextImage} allowCart={currentImageItem ? getCategoryByItem(currentImageItem)?.allow_cart || false : false} onOrderClick={item => {
        orderTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        setCurrentOrderItem(item);
        setOrderDialogOpen(true);
        window.dispatchEvent(new CustomEvent('site-popup:show', { detail: '/order' }));
      }} />
        
        {/* Order Dialog */}
        <OrderDialog isOpen={orderDialogOpen} onClose={() => { setOrderDialogOpen(false); restoreFocus(orderTriggerRef); }} item={currentOrderItem} />
      </div>

      {/* Contact Section */}
      <section id="contact" className="py-20" style={{
      backgroundColor: '#F8FBF4'
    }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row gap-12 items-start">
            {/* Left Side - Title and Contact Info */}
            <div className="w-full md:w-1/2 text-right flex flex-col justify-start pt-12">
              {/* Title with layered effect */}
              <div className="relative mb-12">
                <h2 className="font-allura text-[95px] md:text-[105px] font-semibold text-[#314020]/30 opacity-50 leading-none select-none" style={{
                transform: 'translate(15px, -10px)'
              }}>
                  Contact us
                </h2>
                <h2 className="font-synopsis text-[80px] md:text-[90px] font-semibold text-[#314020] absolute top-1/2 right-0 -translate-y-1/2 leading-none">
                  צור קשר
                </h2>
              </div>

              {/* Contact Information */}
              <div className="space-y-6 mt-10">
                <div className="flex items-center justify-start gap-3 text-lg">
                  <MapPin className="h-6 w-6 text-[#314020]" />
                  <button onClick={openGoogleMaps} className="hover:text-[#314020]/70 transition-colors font-ploni-aaa font-light text-left text-[#314020]">
                    שערי תשובה 14 - מודיעין עילית
                  </button>
                </div>
                
                <div className="flex items-center justify-start gap-3 text-lg">
                  <Mail className="h-6 w-6 text-[#314020]" />
                  <a href="mailto:R0527614436@GMAIL.COM" className="hover:text-[#314020]/70 transition-colors font-ploni-aaa font-light text-[#314020]">
                    R0527614436@GMAIL.COM
                  </a>
                </div>
                
                <div className="flex items-center justify-start gap-3 text-lg">
                  <Phone className="h-6 w-6 text-[#314020]" />
                  <a href="tel:0527614436" className="hover:text-[#314020]/70 transition-colors font-ploni-aaa font-light text-[#314020]">
                    0527614436
                  </a>
                </div>
              </div>
            </div>

            {/* Right Side - Contact Form */}
            <div className="w-full md:w-1/2">
              <form onSubmit={handleContactSubmit} className="space-y-4 p-8">
                <div className="space-y-1 text-right">
                  <label htmlFor="catalog-contact-name" className="block text-sm font-ploni-aaa font-medium text-[#314020]">
                    שם מלא
                  </label>
                  <input id="catalog-contact-name" aria-required="true" type="text" value={contactForm.name} onChange={e => setContactForm({
                  ...contactForm,
                  name: e.target.value
                })} className="w-full bg-transparent border-0 border-b-2 border-[#314020] text-right px-0 py-1 site-focus focus:border-[#314020] font-ploni-aaa font-light text-[#314020]" required />
                </div>

                <div className="space-y-1 text-right">
                  <label htmlFor="catalog-contact-phone" className="block text-sm font-ploni-aaa font-medium text-[#314020]">
                    טלפון
                  </label>
                  <input id="catalog-contact-phone" aria-required="true" type="tel" value={contactForm.phone} onChange={e => setContactForm({
                  ...contactForm,
                  phone: e.target.value
                })} className="w-full bg-transparent border-0 border-b-2 border-[#314020] text-right px-0 py-1 site-focus focus:border-[#314020] font-ploni-aaa font-light text-[#314020]" required />
                </div>

                <div className="space-y-1 text-right">
                  <label htmlFor="catalog-contact-email" className="block text-sm font-ploni-aaa font-medium text-[#314020]">
                    אימייל
                  </label>
                  <input id="catalog-contact-email" aria-required="true" type="email" value={contactForm.email} onChange={e => setContactForm({
                  ...contactForm,
                  email: e.target.value
                })} className="w-full bg-transparent border-0 border-b-2 border-[#314020] text-right px-0 py-1 site-focus focus:border-[#314020] font-ploni-aaa font-light text-[#314020]" required />
                </div>

                <div className="space-y-1 text-right">
                  <label htmlFor="catalog-contact-message" className="block text-sm font-ploni-aaa font-medium text-[#314020]">
                    הודעה
                  </label>
                  <textarea id="catalog-contact-message" aria-required="true" value={contactForm.message} onChange={e => setContactForm({
                  ...contactForm,
                  message: e.target.value
                })} className="w-full bg-transparent border-0 border-b-2 border-[#314020] text-right px-0 py-1 site-focus focus:border-[#314020] font-ploni-aaa font-light min-h-[60px] resize-none text-[#314020]" required />
                </div>

                <div className="flex items-start gap-3 mt-4">
                  <div className="relative flex-shrink-0">
                    <input
                      type="checkbox"
                      id="privacy-checkbox-catalog"
                      aria-required="true"
                      aria-labelledby="privacy-checkbox-catalog-text"
                      checked={privacyAccepted}
                      onChange={(e) => setPrivacyAccepted(e.target.checked)}
                      className="peer sr-only"
                    />
                    <label
                      htmlFor="privacy-checkbox-catalog"
                      className="flex h-4 w-4 cursor-pointer items-center justify-center site-focus-peer rounded border-2 border-[#314020] bg-transparent transition-all duration-200 peer-checked:border-[#314020]"
                    >
                      <svg
                        className="h-10 w-10 text-[#314020] transition-transform duration-200 mt-0.5 ml-0.5"
                        style={{ transform: privacyAccepted ? 'scale(1)' : 'scale(0)' }}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </label>
                  </div>
                  <label id="privacy-checkbox-catalog-text" htmlFor="privacy-checkbox-catalog" className="text-sm text-gray-600 font-ploni-aaa cursor-pointer text-right">
                    קראתי ואני מסכימ/ה ל<Link to="/privacy-policy" className="text-[#314020] hover:underline">מדיניות הפרטיות</Link>
                  </label>
                </div>

                <button type="submit" className="w-full bg-[#314020] hover:bg-[#314020]/90 text-white font-ploni-aaa font-medium text-lg py-3 rounded-full transition-all duration-300 disabled:opacity-50" disabled={isSubmitting || !privacyAccepted}>
                  {isSubmitting ? 'שולח...' : 'שליחה'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>;
};
export default Catalog;