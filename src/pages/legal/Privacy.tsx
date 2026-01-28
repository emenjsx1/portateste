import { Link } from 'react-router-dom';
import portacontrolLogo from '@/assets/portacontrol-logo.png';
import { Mail, Phone, MapPin, Smartphone, Shield, Lock, Eye, Share2, Database, Clock, Globe } from 'lucide-react';

export default function Privacy() {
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
                    <h1 className="text-3xl font-bold mb-2">Política de Privacidade</h1>
                    <p className="text-muted-foreground mb-8">Última atualização: 01 de Janeiro de 2026</p>

                    <div className="prose dark:prose-invert max-w-none space-y-8 text-foreground/90">
                        <section>
                            <p>
                                O <strong>PortaControl</strong> respeita a privacidade dos seus utilizadores, clientes e visitantes, comprometendo-se a proteger os dados pessoais tratados no âmbito da utilização da plataforma.
                            </p>
                            <p className="mt-4">
                                Esta Política de Privacidade descreve como os dados são recolhidos, utilizados, armazenados e protegidos.
                            </p>
                        </section>

                        <section className="p-6 bg-muted/50 rounded-lg border border-border/50">
                            <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
                                <Shield className="w-5 h-5 text-primary" />
                                1. Responsável pelo Tratamento de Dados
                            </h2>
                            <div className="mt-4 space-y-2">
                                <p className="font-bold text-primary italic">PortaControl</p>
                                <div className="grid sm:grid-cols-2 gap-4 mt-4 pt-4 border-t border-border/50 text-sm">
                                    <div className="flex items-center gap-2">
                                        <Mail className="w-4 h-4 text-muted-foreground" />
                                        <span>info@portacontrol.com</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Phone className="w-4 h-4 text-muted-foreground" />
                                        <span>(+258) 21 610 040</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Smartphone className="w-4 h-4 text-muted-foreground" />
                                        <span>(+258) 84 2828 600</span>
                                    </div>
                                    <div className="flex items-start gap-2">
                                        <MapPin className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                                        <span>Av. De Moçambique Nº 1843, Sobre/Loja, Bairro do Jardim, Edifício EDM, Maputo – Moçambique</span>
                                    </div>
                                </div>
                            </div>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
                                <Database className="w-5 h-5 text-primary" />
                                2. Dados Pessoais Recolhidos
                            </h2>
                            <p className="mt-4">O PortaControl pode recolher e tratar os seguintes dados:</p>

                            <div className="grid md:grid-cols-2 gap-6 mt-6">
                                <div className="space-y-3">
                                    <h3 className="font-bold text-foreground/80">a) Dados de Utilizadores e Clientes</h3>
                                    <ul className="list-disc pl-5 space-y-1 text-sm">
                                        <li>Nome</li>
                                        <li>Email</li>
                                        <li>Número de telefone</li>
                                        <li>Cargo/função</li>
                                        <li>Credenciais de acesso</li>
                                        <li>Foto de perfil (quando aplicável)</li>
                                    </ul>
                                </div>
                                <div className="space-y-3">
                                    <h3 className="font-bold text-foreground/80">b) Dados de Empresas</h3>
                                    <ul className="list-disc pl-5 space-y-1 text-sm">
                                        <li>Nome da empresa</li>
                                        <li>Endereço</li>
                                        <li>Contactos</li>
                                        <li>Subdomínio configurado</li>
                                        <li>Plano subscrito</li>
                                    </ul>
                                </div>
                                <div className="space-y-3">
                                    <h3 className="font-bold text-foreground/80">c) Dados de Visitantes</h3>
                                    <ul className="list-disc pl-5 space-y-1 text-sm">
                                        <li>Nome do visitante</li>
                                        <li>Documento de identificação (imagem ou PDF)</li>
                                        <li>Data e hora de entrada/saída</li>
                                        <li>Departamento ou gestor associado</li>
                                    </ul>
                                </div>
                                <div className="space-y-3">
                                    <h3 className="font-bold text-foreground/80">d) Dados Técnicos</h3>
                                    <ul className="list-disc pl-5 space-y-1 text-sm">
                                        <li>Endereço IP</li>
                                        <li>Data e hora de acesso</li>
                                        <li>Registos de atividade (logs)</li>
                                    </ul>
                                </div>
                            </div>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">3. Finalidade do Tratamento</h2>
                            <p className="mt-4">Os dados pessoais são tratados para:</p>
                            <ul className="list-disc pl-5 space-y-2 mt-2">
                                <li>Funcionamento do sistema PortaControl</li>
                                <li>Registo e controlo de visitantes</li>
                                <li>Gestão de acessos e aprovações</li>
                                <li>Envio de notificações por email e WhatsApp</li>
                                <li>Emissão de faturas e recibos</li>
                                <li>Suporte técnico e melhoria contínua da plataforma</li>
                                <li>Cumprimento de obrigações legais</li>
                            </ul>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">4. Base Legal para o Tratamento</h2>
                            <p className="mt-4">O tratamento dos dados baseia-se em:</p>
                            <ul className="list-disc pl-5 space-y-2 mt-2">
                                <li>Execução de contrato (prestação do serviço)</li>
                                <li>Consentimento do titular dos dados, quando aplicável</li>
                                <li>Cumprimento de obrigações legais</li>
                                <li>Interesse legítimo da PortaControl</li>
                            </ul>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
                                <Share2 className="w-5 h-5 text-primary" />
                                5. Partilha de Dados
                            </h2>
                            <p className="mt-4">Os dados poderão ser partilhados apenas quando necessário com:</p>
                            <ul className="list-disc pl-5 space-y-2 mt-2">
                                <li>Fornecedores de serviços tecnológicos (email, WhatsApp, armazenamento)</li>
                                <li>Entidades legais ou reguladoras, quando exigido por lei</li>
                            </ul>
                            <p className="mt-4 font-medium italic text-primary">Em nenhuma circunstância os dados são vendidos ou cedidos para fins comerciais não autorizados.</p>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
                                <Lock className="w-5 h-5 text-primary" />
                                6. Armazenamento e Segurança
                            </h2>
                            <ul className="list-disc pl-5 space-y-2 mt-4">
                                <li>Os dados são armazenados em ambientes seguros.</li>
                                <li>São aplicadas medidas técnicas e organizativas para evitar acesso não autorizado, perda ou uso indevido.</li>
                                <li>Documentos de identificação são armazenados em buckets protegidos.</li>
                            </ul>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
                                <Clock className="w-5 h-5 text-primary" />
                                7. Retenção dos Dados
                            </h2>
                            <ul className="list-disc pl-5 space-y-2 mt-4">
                                <li>Os dados são mantidos apenas pelo período necessário ao cumprimento das finalidades.</li>
                                <li>Após o cancelamento da conta, os dados poderão ser eliminados ou anonimizados, salvo obrigações legais em contrário.</li>
                            </ul>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
                                <Eye className="w-5 h-5 text-primary" />
                                8. Direitos dos Titulares dos Dados
                            </h2>
                            <p className="mt-4">O titular dos dados tem o direito de:</p>
                            <ul className="list-disc pl-5 space-y-2 mt-2">
                                <li>Aceder aos seus dados pessoais</li>
                                <li>Solicitar correção ou atualização</li>
                                <li>Solicitar eliminação, quando legalmente aplicável</li>
                                <li>Limitar ou opor-se ao tratamento</li>
                                <li>Solicitar informações sobre o uso dos dados</li>
                            </ul>
                            <p className="mt-4 italic">Os pedidos devem ser feitos através dos contactos indicados.</p>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">9. Comunicações</h2>
                            <p className="mt-4">Ao utilizar o PortaControl, o utilizador autoriza o envio de comunicações por:</p>
                            <ul className="list-disc pl-5 space-y-2 mt-2">
                                <li>Email</li>
                                <li>WhatsApp</li>
                            </ul>
                            <p className="mt-4 text-sm text-muted-foreground">Estas comunicações incluem notificações operacionais, alertas, documentos e mensagens relacionadas com o serviço.</p>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">10. Cookies</h2>
                            <p className="mt-4">O website do PortaControl pode utilizar cookies para:</p>
                            <ul className="list-disc pl-5 space-y-2 mt-2">
                                <li>Melhorar a experiência do utilizador</li>
                                <li>Análise de desempenho e estatísticas</li>
                                <li>Funcionalidades essenciais do sistema</li>
                            </ul>
                            <p className="mt-4">O utilizador pode gerir cookies através das definições do navegador.</p>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
                                <Globe className="w-5 h-5 text-primary" />
                                11. Transferência Internacional de Dados
                            </h2>
                            <p className="mt-4">Sempre que necessário, os dados poderão ser tratados fora de Moçambique, garantindo-se níveis adequados de proteção e segurança.</p>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">12. Alterações a esta Política</h2>
                            <p className="mt-4">
                                A PortaControl reserva-se o direito de atualizar esta Política de Privacidade a qualquer momento. As alterações entram em vigor após publicação no website do PortaControl.
                            </p>
                        </section>

                        <section>
                            <h2 className="text-xl font-bold text-foreground">13. Lei Aplicável</h2>
                            <p className="mt-4">Esta Política de Privacidade é regida pelas leis da República de Moçambique.</p>
                        </section>

                        <section className="pt-8 border-t border-border/50">
                            <h2 className="text-xl font-bold text-foreground mb-6">14. Contactos</h2>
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
                    <Link to="/legal/terms" className="hover:text-primary transition-colors">Termos & Condições</Link>
                    <span>&bull;</span>
                    <p>&copy; {new Date().getFullYear()} PortaControl. Todos os direitos reservados.</p>
                </div>
            </div>
        </div>
    );
}
