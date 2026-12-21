import { useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clock3, Mail, MapPin, Phone } from 'lucide-react';
import { useAuth, DEMO_ACCOUNT_EMAIL } from '../context/AuthContext';
import LabLinkForm from './LabLinkForm';
import { labNameOf, LAB_SLUG, useLabLink } from './store';

/** /lab-link/<lab>: the hosted form. ?embed=1 is the bare version a website shows in a frame. */
export function LabLinkPublicPage() {
  const { slug } = useParams();
  const [q] = useSearchParams();
  const embed = q.get('embed') === '1';
  const { config } = useLabLink();
  const name = labNameOf(config);
  useEffect(() => {
    const before = document.title;
    document.title = `Send files · ${name}`;
    return () => { document.title = before; };
  }, [name]);
  if (slug !== LAB_SLUG) return <p className="min-h-screen flex items-center justify-center p-6 text-sm text-[#3A3A4A]">This link isn’t right. Ask your lab for a new one.</p>;
  return (
    <main className={embed ? '' : 'min-h-screen bg-[#F4F6FB] px-4 py-6 sm:py-12'}>
      <div className="max-w-[720px] mx-auto">
        <LabLinkForm config={config} start={{ caseNumber: q.get('case') ?? '' }} />
        <p className="text-center text-xs text-[#717182] py-4">Powered by Smile Genius</p>
      </div>
    </main>
  );
}

/** Flows only: a stand-in for the lab's own website, with the form in the embed code's frame. */
export function LabWebsiteDemo() {
  const navigate = useNavigate();
  const [q] = useSearchParams();
  const { user, login } = useAuth();
  const { config, requests } = useLabLink();
  // Lands on the tab that holds the newest request, so files just sent are on screen.
  const toPortal = () => { if (!user) login(DEMO_ACCOUNT_EMAIL, 'demo'); navigate(`/lab/requests?view=${requests[0]?.status === 'linked' && !requests[0].seen ? 'matched' : 'review'}`); };
  return (
    <div className="min-h-screen bg-white text-[#1E2A35]">
      <div className="bg-[#030213] text-white px-4 sm:px-8 py-2.5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        <button onClick={() => navigate('/flows/lab-link')} className="inline-flex items-center gap-1.5 font-semibold hover:underline"><ArrowLeft className="w-3.5 h-3.5" /> Back to the walkthrough</button>
        <span className="text-white/75">Example of a lab’s website. The form is Lab Link, added with the embed code.</span>
        <button onClick={toPortal} className="sm:ml-auto inline-flex items-center gap-1.5 font-semibold hover:underline">See files arrive in the lab portal <ArrowRight className="w-3.5 h-3.5" /></button>
      </div>
      <header className="max-w-6xl mx-auto px-4 sm:px-8 py-5 flex flex-wrap items-center gap-x-8 gap-y-3">
        <span className="text-lg font-semibold">{labNameOf(config)}</span>
        <span className="sm:ml-auto flex flex-wrap gap-x-6 gap-y-1 text-sm text-[#4A5865]" aria-hidden><span>Our work</span><span>Services</span><span className="font-semibold text-[#1E2A35] border-b-2 border-[#1E2A35]">Send files</span><span>Contact</span></span>
      </header>
      <div className="border-t border-[#E4E9ED]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-8 lg:gap-14 items-start">
          <aside>
            <h1 className="text-3xl font-semibold text-balance">Send us files for a case</h1>
            <p className="mt-3 text-sm leading-relaxed text-[#4A5865]">Extra scans, shade photos or a signed prescription: send them here instead of by email.</p>
            <ul className="mt-6 space-y-3 text-sm text-[#4A5865]">
              <li className="flex gap-2.5"><Phone className="w-4 h-4 mt-0.5 flex-shrink-0" />+44 20 7946 0012</li>
              <li className="flex gap-2.5"><Mail className="w-4 h-4 mt-0.5 flex-shrink-0" />hello@sg-lab.example</li>
              <li className="flex gap-2.5"><MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />48 Borough High Street, London</li>
              <li className="flex gap-2.5"><Clock3 className="w-4 h-4 mt-0.5 flex-shrink-0" />Monday to Friday, 8:30 to 17:30</li>
            </ul>
          </aside>
          <iframe src={`/lab-link/${LAB_SLUG}?embed=1${q.get('case') ? `&case=${encodeURIComponent(q.get('case')!)}` : ''}`} title={`Send files to ${labNameOf(config)}`} className="w-full h-[1640px] sm:h-[1340px] border-0" />
        </div>
      </div>
    </div>
  );
}
