import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import orderArrow from '@/assets/order-arrow.png';
import { useToast } from '@/hooks/use-toast';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface CatalogItem {
  id: string;
  title: string;
  image_url: string;
  price: string | null;
  category_id: string;
  created_at: string;
}

interface OrderDialogProps {
  isOpen: boolean;
  onClose: () => void;
  item: CatalogItem | null;
}

export const OrderDialog: React.FC<OrderDialogProps> = ({ isOpen, onClose, item }) => {
  const navigate = useNavigate();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phoneEvent, setPhoneEvent] = useState('');
  const [phoneMechuteNet, setPhoneMechuteNet] = useState('');
  const [email, setEmail] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [street, setStreet] = useState('');
  const [building, setBuilding] = useState('');
  const [entrance, setEntrance] = useState('');
  const [floor, setFloor] = useState('');
  const [dressColor, setDressColor] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bit' | 'credit' | 'transfer' | ''>('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  // Fetch category name
  const { data: category } = useQuery({
    queryKey: ['category', item?.category_id],
    queryFn: async () => {
      if (!item?.category_id) return null;
      const { data, error } = await supabase
        .from('categories')
        .select('name')
        .eq('id', item.category_id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!item?.category_id
  });

  if (!item) return null;

  const isSitePopupInteraction = (event: Event) => {
    const originalTarget = event.target;
    return originalTarget instanceof Element && Boolean(originalTarget.closest('[data-site-popup-root="true"]'));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!firstName || !lastName || !phoneEvent || !eventDate || !paymentMethod) {
      toast({
        title: "שגיאה",
        description: "אנא מלא את כל השדות הנדרשים",
        variant: "destructive"
      });
      return;
    }

    if (!privacyAccepted) {
      toast({
        title: "שגיאה",
        description: "יש לאשר את קריאת תנאי השימוש ומדיניות הפרטיות",
        variant: "destructive"
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const orderData = {
        customer_name: `${firstName} ${lastName}`,
        phone: phoneEvent,
        phone_mechutenet: phoneMechuteNet,
        email: email || null,
        notes: notes || null,
        event_date: new Date(eventDate).toISOString(),
        day_of_week: dayOfWeek,
        address: `${address}, ${city}, ${street}, בניין ${building}, כניסה ${entrance}, קומה ${floor}`,
        dress_color: dressColor,
        payment_method: paymentMethod,
        items: JSON.stringify([{
          id: item.id,
          title: item.title,
          image_url: item.image_url,
          price: item.price,
          quantity: 1
        }]),
        created_at: new Date().toISOString()
      };

      const { error } = await supabase.functions.invoke('send-order', {
        body: orderData
      });

      if (error) throw error;

      // Reset form and close
      setFirstName('');
      setLastName('');
      setPhoneEvent('');
      setPhoneMechuteNet('');
      setEmail('');
      setEventDate('');
      setDayOfWeek('');
      setAddress('');
      setCity('');
      setStreet('');
      setBuilding('');
      setEntrance('');
      setFloor('');
      setDressColor('');
      setNotes('');
      setPaymentMethod('');
      setPrivacyAccepted(false);
      onClose();
      navigate('/order-confirmation');
    } catch (error) {
      console.error('Error submitting order:', error);
      toast({
        title: "שגיאה",
        description: "אירעה שגיאה בשליחת ההזמנה. אנא נסו שוב",
        variant: "destructive"
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        className="w-[95vw] max-w-5xl p-0 flex flex-col overflow-hidden border-[3px] border-[#314020] rounded-2xl md:max-h-[98dvh] max-h-[90dvh]"
        style={{ backgroundColor: '#F5F0E8' }}
        onPointerDownOutside={(event) => {
          if (isSitePopupInteraction(event.detail.originalEvent)) event.preventDefault();
        }}
        onInteractOutside={(event) => {
          if (isSitePopupInteraction(event.detail.originalEvent)) event.preventDefault();
        }}
      >
        <VisuallyHidden>
          <DialogTitle>הזמנת פריט: {item.title}</DialogTitle>
          <DialogDescription>מלא את הפרטים להשלמת ההזמנה</DialogDescription>
        </VisuallyHidden>
        
        <form onSubmit={handleSubmit} className="relative p-6 md:p-8 flex flex-col min-h-0 overflow-y-auto overscroll-contain">
          {/* Category Title */}
          {category && (
            <h2 className="text-3xl md:text-4xl lg:text-5xl font-synopsis font-bold text-center text-[#314020] mb-6 md:mb-8">
              {category.name}
            </h2>
          )}
          
          {/* Form and Image Layout */}
          <div className="flex flex-col md:flex-row gap-6 md:gap-10">
            {/* Image Section - Left side on desktop */}
            <div className="md:w-[35%] flex flex-col items-center order-first md:order-none self-stretch">
              <p className="font-synopsis text-xl md:text-2xl text-[#314020] mb-3 font-bold">דגם {item.title}</p>
              <div className="w-full rounded-2xl overflow-hidden bg-[#6B8E4E] max-h-[200px] md:max-h-none md:flex-1">
                <img 
                  src={item.image_url} 
                  alt={item.title}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Form Section - Left side on desktop */}
            <div className="md:w-[65%] flex flex-col gap-3 md:gap-4">
              {/* Row 1: Names */}
              <div className="grid grid-cols-2 gap-4 md:gap-6">
                <div className="border-b border-[#314020]">
                  <Input
                    type="text"
                    placeholder="שם פרטי"
                    aria-label="שם פרטי"
                    aria-required="true"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="text-right border-0 bg-transparent site-focus focus-visible:ring-0 focus-visible:ring-offset-0 py-2 h-10 text-base font-ploni-aaa placeholder:text-[#314020]/70"
                    required
                  />
                </div>
                <div className="border-b border-[#314020]">
                  <Input
                    type="text"
                    placeholder="שם משפחה"
                    aria-label="שם משפחה"
                    aria-required="true"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="text-right border-0 bg-transparent site-focus focus-visible:ring-0 focus-visible:ring-offset-0 py-2 h-10 text-base font-ploni-aaa placeholder:text-[#314020]/70"
                    required
                  />
                </div>
              </div>

              {/* Row 2: Phones */}
              <div className="grid grid-cols-2 gap-4 md:gap-6">
                <div className="border-b border-[#314020]">
                  <Input
                    type="tel"
                    placeholder="פלאפון זמין ביום האירוע:"
                    aria-label="פלאפון זמין ביום האירוע:"
                    aria-required="true"
                    value={phoneEvent}
                    onChange={(e) => setPhoneEvent(e.target.value)}
                    className="text-right border-0 bg-transparent site-focus focus-visible:ring-0 focus-visible:ring-offset-0 py-2 h-10 text-base font-ploni-aaa placeholder:text-[#314020]/70"
                    required
                  />
                </div>
                <div className="border-b border-[#314020]">
                  <Input
                    type="tel"
                    placeholder="פלאפון מחותנת:"
                    aria-label="פלאפון מחותנת:"
                    aria-required="false"
                    aria-description="שדה אופציונלי"
                    value={phoneMechuteNet}
                    onChange={(e) => setPhoneMechuteNet(e.target.value)}
                    className="text-right border-0 bg-transparent site-focus focus-visible:ring-0 focus-visible:ring-offset-0 py-2 h-10 text-base font-ploni-aaa placeholder:text-[#314020]/70"
                  />
                </div>
              </div>

              {/* Row 3: Email */}
              <div className="border-b border-[#314020]">
                <Input
                  type="email"
                  placeholder="אימייל (לקבלת אישור הזמנה):"
                  aria-label="אימייל (לקבלת אישור הזמנה):"
                  aria-required="false"
                  aria-description="שדה אופציונלי"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="text-right border-0 bg-transparent site-focus focus-visible:ring-0 focus-visible:ring-offset-0 py-2 h-10 text-base font-ploni-aaa placeholder:text-[#314020]/70"
                  dir="ltr"
                />
              </div>

              {/* Row 3: Event Date and Day */}
              <div className="grid grid-cols-2 gap-4 md:gap-6">
                <div className="border-b border-[#314020]">
                  <Input
                    type="date"
                    placeholder="תאריך האירוע:"
                    aria-label="תאריך האירוע:"
                    aria-required="true"
                    aria-description="שדה חובה"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="text-right border-0 bg-transparent site-focus focus-visible:ring-0 focus-visible:ring-offset-0 py-2 h-10 text-base font-ploni-aaa placeholder:text-[#314020]/70"
                    required
                  />
                </div>
                <div className="border-b border-[#314020]">
                  <Input
                    type="text"
                    placeholder="יום בשבוע:"
                    aria-label="יום בשבוע:"
                    aria-required="false"
                    aria-description="שדה אופציונלי"
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(e.target.value)}
                    className="text-right border-0 bg-transparent site-focus focus-visible:ring-0 focus-visible:ring-offset-0 py-2 h-10 text-base font-ploni-aaa placeholder:text-[#314020]/70"
                  />
                </div>
              </div>

              {/* Address Section Title */}
              <p className="text-right font-synopsis text-[#314020] font-bold text-base mt-2">כתובת למשלוח:</p>

              {/* Row 4: City and Street */}
              <div className="grid grid-cols-2 gap-4 md:gap-6">
                <div className="border-b border-[#314020]">
                  <Input
                    type="text"
                    placeholder="עיר:"
                    aria-label="עיר:"
                    aria-required="false"
                    aria-description="שדה אופציונלי"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="text-right border-0 bg-transparent site-focus focus-visible:ring-0 focus-visible:ring-offset-0 py-2 h-10 text-base font-ploni-aaa placeholder:text-[#314020]/70"
                  />
                </div>
                <div className="border-b border-[#314020]">
                  <Input
                    type="text"
                    placeholder="רחוב:"
                    aria-label="רחוב:"
                    aria-required="false"
                    aria-description="שדה אופציונלי"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    className="text-right border-0 bg-transparent site-focus focus-visible:ring-0 focus-visible:ring-offset-0 py-2 h-10 text-base font-ploni-aaa placeholder:text-[#314020]/70"
                  />
                </div>
              </div>

              {/* Row 5: Building, Entrance, Floor */}
              <div className="grid grid-cols-3 gap-4 md:gap-6">
                <div className="border-b border-[#314020]">
                  <Input
                    type="text"
                    placeholder="בנין:"
                    aria-label="בנין:"
                    aria-required="false"
                    aria-description="שדה אופציונלי"
                    value={building}
                    onChange={(e) => setBuilding(e.target.value)}
                    className="text-right border-0 bg-transparent site-focus focus-visible:ring-0 focus-visible:ring-offset-0 py-2 h-10 text-base font-ploni-aaa placeholder:text-[#314020]/70"
                  />
                </div>
                <div className="border-b border-[#314020]">
                  <Input
                    type="text"
                    placeholder="כניסה (אופציונלי):"
                    aria-label="כניסה (אופציונלי):"
                    aria-required="false"
                    aria-description="שדה אופציונלי"
                    value={entrance}
                    onChange={(e) => setEntrance(e.target.value)}
                    className="text-right border-0 bg-transparent site-focus focus-visible:ring-0 focus-visible:ring-offset-0 py-2 h-10 text-base font-ploni-aaa placeholder:text-[#314020]/70"
                  />
                </div>
                <div className="border-b border-[#314020]">
                  <Input
                    type="text"
                    placeholder="קומה:"
                    aria-label="קומה:"
                    aria-required="false"
                    aria-description="שדה אופציונלי"
                    value={floor}
                    onChange={(e) => setFloor(e.target.value)}
                    className="text-right border-0 bg-transparent site-focus focus-visible:ring-0 focus-visible:ring-offset-0 py-2 h-10 text-base font-ploni-aaa placeholder:text-[#314020]/70"
                  />
                </div>
              </div>


              {/* Row 6: Dress Color */}
              <div className="border-b border-[#314020]">
                <Input
                  type="text"
                  placeholder="גוון שמלה:"
                  aria-label="גוון שמלה:"
                  aria-required="false"
                  aria-description="שדה אופציונלי"
                  value={dressColor}
                  onChange={(e) => setDressColor(e.target.value)}
                  className="text-right border-0 bg-transparent site-focus focus-visible:ring-0 focus-visible:ring-offset-0 py-2 h-10 text-base font-ploni-aaa placeholder:text-[#314020]/70"
                />
              </div>

              {/* Row 7: Notes */}
              <div className="border-b border-[#314020]">
                <Input
                  type="text"
                  placeholder="הערות (לא חובה):"
                  aria-label="הערות (לא חובה):"
                  aria-required="false"
                  aria-description="שדה אופציונלי"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="text-right border-0 bg-transparent site-focus focus-visible:ring-0 focus-visible:ring-offset-0 py-2 h-10 text-base font-ploni-aaa placeholder:text-[#314020]/70"
                />
              </div>

              {/* Payment Method */}
              <div className="pt-2">
                <p className="text-right font-synopsis text-[#314020] mb-3 text-base">אמצעי תשלום:</p>
                <div role="group" aria-label="אמצעי תשלום, חובה" className="flex gap-3 justify-end flex-wrap">
                  <button
                    type="button"
                    aria-pressed={paymentMethod === 'transfer'}
                    onClick={() => setPaymentMethod('transfer')}
                    className={`px-5 md:px-8 py-2 rounded-full border-2 font-synopsis transition-all text-base ${
                      paymentMethod === 'transfer' 
                        ? 'bg-[#314020] text-white border-[#314020]' 
                        : 'bg-transparent text-[#314020] border-[#314020] hover:bg-[#314020]/10'
                    }`}
                  >
                    העברה
                  </button>
                  <button
                    type="button"
                    aria-pressed={paymentMethod === 'credit'}
                    onClick={() => setPaymentMethod('credit')}
                    className={`px-5 md:px-8 py-2 rounded-full border-2 font-synopsis transition-all text-base ${
                      paymentMethod === 'credit' 
                        ? 'bg-[#314020] text-white border-[#314020]' 
                        : 'bg-transparent text-[#314020] border-[#314020] hover:bg-[#314020]/10'
                    }`}
                  >
                    אשראי
                  </button>
                  <button
                    type="button"
                    aria-pressed={paymentMethod === 'bit'}
                    onClick={() => setPaymentMethod('bit')}
                    className={`px-5 md:px-8 py-2 rounded-full border-2 font-synopsis transition-all text-base ${
                      paymentMethod === 'bit' 
                        ? 'bg-[#314020] text-white border-[#314020]' 
                        : 'bg-transparent text-[#314020] border-[#314020] hover:bg-[#314020]/10'
                    }`}
                  >
                    ביט
                  </button>
                  <button
                    type="button"
                    aria-pressed={paymentMethod === 'cash'}
                    onClick={() => setPaymentMethod('cash')}
                    className={`px-5 md:px-8 py-2 rounded-full border-2 font-synopsis transition-all text-base ${
                      paymentMethod === 'cash' 
                        ? 'bg-[#314020] text-white border-[#314020]' 
                        : 'bg-transparent text-[#314020] border-[#314020] hover:bg-[#314020]/10'
                    }`}
                  >
                    מזומן
                  </button>
                </div>

                {/* Payment Method Info - Fixed height to prevent layout shift */}
                <div className="h-6 mt-2">
                  {paymentMethod === 'cash' && (
                    <p className="font-synopsis text-[#314020] text-sm text-right">ניצור איתכם קשר בהמשך לצורך התשלום</p>
                  )}
                  {paymentMethod === 'bit' && (
                    <p className="font-synopsis text-[#314020] text-sm text-right">לתשלום בביט: 052-7669989</p>
                  )}
                  {paymentMethod === 'credit' && (
                    <p className="font-synopsis text-[#314020] text-sm text-right">ניצור איתכם קשר בהמשך לצורך התשלום</p>
                  )}
                  {paymentMethod === 'transfer' && (
                    <p className="font-synopsis text-[#314020] text-sm text-right">בנק מזרחי טפחות (20) סניף 722 חשבון 102979 ע"ש רחל רובינשטיין</p>
                  )}
                </div>

                {/* Submit Button - Below payment buttons */}
                <div className="pt-4 md:pt-6 flex flex-col items-center">
                  <div
                    className="flex items-start gap-3 mb-4 cursor-pointer select-none"
                    dir="rtl"
                    onClick={() => setPrivacyAccepted((v) => !v)}
                  >
                    <div className="relative flex-shrink-0 pointer-events-none">
                      <input
                        type="checkbox"
                        id="privacy-checkbox-order-dialog"
                        aria-required="true"
                        aria-labelledby="order-dialog-privacy-text"
                        checked={privacyAccepted}
                        onChange={(e) => setPrivacyAccepted(e.target.checked)}
                        className="peer sr-only"
                      />
                      <label
                        htmlFor="privacy-checkbox-order-dialog"
                        className="flex h-4 w-4 cursor-pointer items-center justify-center site-focus-peer rounded border-2 border-[#314020] bg-transparent transition-all duration-200"
                      >
                        <svg
                          className="h-10 w-10 text-[#314020] transition-transform duration-200 mt-0.5 ml-0.5 pointer-events-none"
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
                    <span id="order-dialog-privacy-text" className="text-xs md:text-sm text-gray-600 cursor-pointer text-right">
                      קראתי ואני מאשר/ת את <a onClick={(e) => e.stopPropagation()} href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-[#314020] hover:underline">תנאי השימוש ומדיניות הפרטיות</a>
                    </span>
                  </div>
                  <Button
                    type="submit"
                    disabled={isSubmitting || !privacyAccepted}
                    className="bg-[#314020] hover:bg-[#314020]/90 text-white rounded-full px-8 md:px-12 py-2.5 md:py-3 flex items-center justify-center gap-3 font-synopsis font-bold disabled:opacity-50 text-lg md:text-xl"
                  >
                    <span>{isSubmitting ? 'שולח...' : 'שליחת הזמנה'}</span>
                    <img src={orderArrow} alt="" className="h-5 w-5 md:h-6 md:w-6" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
