import { useAuth } from '../context/AuthContext.jsx';
import coast from './coast.svg';

export default function Home() {
  const { user, loading } = useAuth();
  return <section className="welcome" aria-labelledby="welcome-title">
    <div className="welcome-copy">
      <p className="eyebrow">SmartRent · Car rental</p>
      <h1 id="welcome-title">Where to<br /><em>next?</em></h1>
      <p className="welcome-intro">Find a car for your trip. Compare daily rates and check availability for your dates.</p>
      <div className="welcome-actions">
        <a href="#/catalog">Car catalog <span aria-hidden="true">→</span></a>
        {!loading && (user
          ? <a href={user.role === 'admin' ? '#/admin' : '#/bookings'}>{user.role === 'admin' ? 'Admin' : 'My bookings'}</a>
          : <a href="#/login">Sign in</a>)}
      </div>
    </div>
    <img className="welcome-art" src={coast} alt="" width="720" height="620" />
  </section>;
}
