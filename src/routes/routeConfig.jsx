import { LandingPage, LoginPage, BookingPage, PaymentPage, RecoverPage, NotFoundPage } from '../pages/StudioPages';
import { Navigate } from 'react-router-dom';
import AdminPage from '../admin/AdminPage.jsx';
const routeConfig = [
 {path:'/',element:<LandingPage/>},
 // Cadastro de clientes desativado: só a administradora tem login.
 {path:'/cadastrar',element:<Navigate to="/" replace/>}, {path:'/cadastro',element:<Navigate to="/" replace/>},
 {path:'/entrar',element:<LoginPage/>}, {path:'/login',element:<LoginPage/>},
 {path:'/agendar',element:<BookingPage/>}, {path:'/pagamento',element:<PaymentPage/>},
 {path:'/admin',element:<AdminPage/>},
 {path:'/recuperar-senha',element:<RecoverPage/>}, {path:'*',element:<NotFoundPage/>}
];
export { routeConfig };
