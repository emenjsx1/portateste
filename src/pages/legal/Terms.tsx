import { Link } from 'react-router-dom';
import portacontrolLogo from '@/assets/portacontrol-logo.png';
import { Mail, Phone, MapPin, Smartphone } from 'lucide-react';

export default function Terms() {
    return (
        <div className="min-h-screen bg-background">
            <header className="border-b border-border/50 sticky top-0 bg-background/95 backdrop-blur z-50">
                <div className="container mx-auto px-4 h-16 flex items-center justify-between">
                    <Link to="/" className="flex items-center gap-2">
                        <img src={portacontrolLogo} alt="PortaControl" className="h-14 w-auto" />
                    </Link>
                </div>
            </header>

            <div className="container mx-auto px-4 py-12 max-w-4xl">
                <div className="bg-card border rounded-xl p-8 md:p-12 shadow-sm">
                    <h1 className="text-3xl font-bold mb-2">Termos & Condições</h1>
                    <p className="text-muted-foreground mb-8">Última atualização: 01 de Janeiro de 2026</p>

                    <div className="prose dark:prose-invert max-w-none space-y-8 text-foreground/90">
                        <section>
                            <p>
                                Bem-vindo ao <strong>PortaControl</strong>, um sistema de gestão de visitantes operado pela PortaControl.
                            </p>
                            <p className="mt-4">
                                Estes Termos & Condições regulam o acesso e a utilização da plataforma PortaControl, incluindo o website, aplicações, funcionalidades, integrações e todos os serviços associados.
                            </p>
                            <p className="mt-4 font-medium">
                                Ao criar uma conta, aceder ou utilizar o PortaControl, o utilizador declara ter lido, compreendido e aceite integralmente os presentes Termos & Condições.
                            </p>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">1. Definições</h2>
                            <ul className="list-disc pl-5 space-y-2 mt-4">
                                <li><strong>PortaControl:</strong> O produto e marca de sistema de gestão de visitantes.</li>
                                <li><strong>Utilizador:</strong> Pessoa singular ou coletiva que utiliza o sistema.</li>
                                <li><strong>Cliente:</strong> Entidade que cria conta e subscreve um plano.</li>
                                <li><strong>Gestor:</strong> Utilizador autorizado pelo Cliente para administrar o sistema.</li>
                                <li><strong>Visitante:</strong> Pessoa registada para efeitos de controlo de acesso.</li>
                            </ul>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">2. Objeto</h2>
                            <p className="mt-4">O PortaControl disponibiliza uma solução tecnológica para:</p>
                            <ul className="list-disc pl-5 space-y-2 mt-2">
                                <li>Registo, controlo e histórico de visitantes</li>
                                <li>Gestão de entradas e saídas</li>
                                <li>Aprovação ou rejeição de acessos</li>
                                <li>Envio de notificações por email e WhatsApp</li>
                                <li>Emissão de relatórios e documentos</li>
                                <li>Gestão de utilizadores, permissões e configurações</li>
                            </ul>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">3. Criação e Gestão de Conta</h2>
                            <ul className="list-disc pl-5 space-y-2 mt-4">
                                <li>O utilizador compromete-se a fornecer informações verdadeiras, completas e atualizadas.</li>
                                <li>As credenciais de acesso são pessoais e intransmissíveis.</li>
                                <li>O Cliente é totalmente responsável pelas atividades realizadas na sua conta e pelas ações dos utilizadores por si autorizados.</li>
                            </ul>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">4. Planos, Subscrições e Pagamentos</h2>
                            <ul className="list-disc pl-5 space-y-2 mt-4">
                                <li>O PortaControl disponibiliza planos gratuitos e planos pagos.</li>
                                <li>Planos pagos são ativados após confirmação do pagamento.</li>
                                <li>O plano gratuito pode ser ativado sem inserção de dados de pagamento.</li>
                                <li>PortalControl reserva-se o direito de alterar preços, planos e funcionalidades, mediante comunicação prévia sempre que aplicável.</li>
                            </ul>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">5. Utilização Aceitável</h2>
                            <p className="mt-4">É expressamente proibido:</p>
                            <ul className="list-disc pl-5 space-y-2 mt-2">
                                <li>Utilizar o sistema para fins ilegais ou fraudulentos</li>
                                <li>Aceder ou tentar aceder a dados de terceiros sem autorização</li>
                                <li>Introduzir vírus, malware ou qualquer código prejudicial</li>
                                <li>Violar leis de proteção de dados ou direitos de privacidade</li>
                            </ul>
                            <p className="mt-4">A violação destes termos poderá resultar na suspensão ou cancelamento imediato da conta.</p>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">6. Proteção de Dados e Privacidade</h2>
                            <ul className="list-disc pl-5 space-y-2 mt-4">
                                <li>A PortaControl compromete-se a tratar os dados pessoais de acordo com a legislação aplicável.</li>
                                <li>Os dados recolhidos destinam-se exclusivamente ao funcionamento do sistema.</li>
                                <li>O Cliente é responsável por garantir base legal para o tratamento dos dados dos seus visitantes.</li>
                            </ul>
                            <p className="mt-4">Para mais informações, consulte a <Link to="/legal/privacy" className="text-primary hover:underline">Política de Privacidade</Link>.</p>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">7. Comunicações e Notificações</h2>
                            <ul className="list-disc pl-5 space-y-2 mt-4">
                                <li>O PortaControl poderá enviar comunicações por email e WhatsApp.</li>
                                <li>Estas comunicações incluem notificações operacionais, alertas, confirmações, faturas, recibos e mensagens relacionadas com o serviço.</li>
                                <li>Ao utilizar a plataforma, o utilizador autoriza o envio destas comunicações.</li>
                            </ul>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">8. Disponibilidade do Serviço</h2>
                            <ul className="list-disc pl-5 space-y-2 mt-4">
                                <li>A PortaControl envida esforços para garantir a disponibilidade do PortaControl.</li>
                                <li>Poderão ocorrer interrupções temporárias por motivos técnicos, manutenção ou força maior.</li>
                                <li>Não é garantida a operação contínua ou isenta de erros.</li>
                            </ul>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">9. Propriedade Intelectual</h2>
                            <p className="mt-4">
                                Todo o software, código, funcionalidades, marca, logótipos, conteúdos, layout e design do PortaControl são propriedade exclusiva da PortaControl, estando protegidos pela legislação aplicável.
                            </p>
                            <p className="mt-4 italic">
                                É proibida a reprodução, modificação ou distribuição sem autorização prévia por escrito.
                            </p>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">10. Limitação de Responsabilidade</h2>
                            <ul className="list-disc pl-5 space-y-2 mt-4">
                                <li>A PortaControl não se responsabiliza por danos indiretos, lucros cessantes ou perdas de dados.</li>
                                <li>O uso do PortaControl é feito por conta e risco do utilizador.</li>
                                <li>O Cliente é responsável pelas decisões tomadas com base nas informações disponibilizadas pelo sistema.</li>
                            </ul>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">11. Suspensão e Cancelamento</h2>
                            <ul className="list-disc pl-5 space-y-2 mt-4">
                                <li>A PortaControl pode suspender ou cancelar contas em caso de violação destes Termos.</li>
                                <li>O Cliente pode cancelar a sua conta de acordo com as condições do plano subscrito.</li>
                            </ul>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">12. Alterações aos Termos</h2>
                            <p className="mt-4">
                                A PortaControl reserva-se o direito de alterar estes Termos & Condições a qualquer momento. As alterações entram em vigor após publicação no website do PortaControl.
                            </p>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">13. Lei Aplicável e Foro</h2>
                            <p className="mt-4">
                                Os presentes Termos & Condições são regidos pelas leis da República de Moçambique.
                            </p>
                            <p className="mt-4">
                                Para qualquer litígio, é competente o foro da cidade de Maputo, com renúncia expressa a qualquer outro.
                            </p>
                        </section>

                        <section className="pt-8 border-t border-border/50">
                            <h2 className="text-xl font-bold text-foreground mb-6">14. Contactos</h2>
                            <p className="mb-6">Para esclarecimentos, suporte ou questões legais, contacte:</p>

                            <div className="grid md:grid-cols-2 gap-6 text-sm">
                                <div className="space-y-4">
                                    <p className="font-bold text-base text-primary">PortaControl</p>
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                                            <Mail className="w-4 h-4" />
                                        </div>
                                        <span>info@portacontrol.com</span>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                                            <Phone className="w-4 h-4" />
                                        </div>
                                        <span>(+258) 21 610 040</span>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                                            <Smartphone className="w-4 h-4" />
                                        </div>
                                        <span>(+258) 84 2828 600</span>
                                    </div>
                                    <div className="flex items-start gap-3">
                                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
                                            <MapPin className="w-4 h-4" />
                                        </div>
                                        <span>
                                            Av. de Moçambique Nº 1843, Sobre/Loja<br />
                                            Bairro do Jardim, Edifício EDM,<br />
                                            Maputo – Moçambique
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </section>
                    </div>
                </div>

                <div className="mt-12 text-center text-sm text-muted-foreground flex items-center justify-center gap-4">
                    <Link to="/legal/privacy" className="hover:text-primary transition-colors">Política de Privacidade</Link>
                    <span>&bull;</span>
                    <p>&copy; {new Date().getFullYear()} PortaControl. Todos os direitos reservados.</p>
                </div>
            </div>
        </div>
    );
}
