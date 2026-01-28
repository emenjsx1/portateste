CREATE EXTENSION IF NOT EXISTS "pg_graphql" WITH SCHEMA "graphql";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "plpgsql" WITH SCHEMA "pg_catalog";
CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";
BEGIN;

--
-- PostgreSQL database dump
--


-- Dumped from database version 17.6
-- Dumped by pg_dump version 18.1

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--



--
-- Name: app_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.app_role AS ENUM (
    'admin',
    'user',
    'manager',
    'super_admin'
);


--
-- Name: campaign_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.campaign_status AS ENUM (
    'draft',
    'scheduled',
    'sent',
    'failed'
);


--
-- Name: visitor_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.visitor_status AS ENUM (
    'pending',
    'checked_in',
    'checked_out',
    'cancelled'
);


--
-- Name: get_user_company_id(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_user_company_id(_user_id uuid) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT company_id FROM public.profiles WHERE id = _user_id
$$;


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, NEW.raw_user_meta_data ->> 'full_name');
  
  -- Dar role 'user' por padrão
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user');
  
  RETURN NEW;
END;
$$;


--
-- Name: has_role(uuid, public.app_role); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;


--
-- Name: is_super_admin(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_super_admin(_user_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = 'super_admin'
  )
$$;


--
-- Name: notify_visitor_status_change(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_visitor_status_change() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  -- Check-in notification
  IF NEW.status = 'checked_in' AND (OLD.status IS NULL OR OLD.status != 'checked_in') THEN
    INSERT INTO public.notifications (company_id, type, title, message, data)
    VALUES (
      NEW.company_id,
      'check_in',
      'Novo Check-in',
      'Visitante ' || NEW.full_name || ' fez check-in',
      jsonb_build_object('visitor_id', NEW.id, 'visitor_name', NEW.full_name)
    );
  END IF;
  
  -- Check-out notification
  IF NEW.status = 'checked_out' AND (OLD.status IS NULL OR OLD.status != 'checked_out') THEN
    INSERT INTO public.notifications (company_id, type, title, message, data)
    VALUES (
      NEW.company_id,
      'check_out',
      'Check-out realizado',
      'Visitante ' || NEW.full_name || ' fez check-out',
      jsonb_build_object('visitor_id', NEW.id, 'visitor_name', NEW.full_name)
    );
  END IF;
  
  RETURN NEW;
END;
$$;


--
-- Name: update_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_updated_at() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


SET default_table_access_method = heap;

--
-- Name: campaigns; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.campaigns (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    title text NOT NULL,
    subject text,
    content text,
    channel text DEFAULT 'email'::text,
    status public.campaign_status DEFAULT 'draft'::public.campaign_status,
    scheduled_at timestamp with time zone,
    sent_at timestamp with time zone,
    total_sent integer DEFAULT 0,
    total_delivered integer DEFAULT 0,
    total_read integer DEFAULT 0,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: companies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.companies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    cnpj text,
    address text,
    phone text,
    email text,
    logo_url text,
    qr_code_public text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    website text,
    city text,
    country text DEFAULT 'Moçambique'::text
);


--
-- Name: company_plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.company_plans (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    plan_id uuid NOT NULL,
    status text DEFAULT 'active'::text,
    started_at timestamp with time zone DEFAULT now(),
    expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: departments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.departments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: managers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.managers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    department_id uuid,
    name text NOT NULL,
    email text,
    phone text,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: message_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.message_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    instance_id uuid,
    visitor_id uuid,
    direction text DEFAULT 'outbound'::text NOT NULL,
    phone text,
    content text NOT NULL,
    channel text DEFAULT 'whatsapp'::text NOT NULL,
    status text DEFAULT 'sent'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: message_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.message_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid,
    name text NOT NULL,
    subject text,
    content text NOT NULL,
    channel text DEFAULT 'email'::text NOT NULL,
    category text DEFAULT 'boas-vindas'::text NOT NULL,
    is_default boolean DEFAULT false,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    user_id uuid,
    type text DEFAULT 'info'::text NOT NULL,
    title text NOT NULL,
    message text NOT NULL,
    is_read boolean DEFAULT false NOT NULL,
    data jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: payment_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    current_plan_id uuid,
    new_plan_id uuid NOT NULL,
    amount numeric DEFAULT 0 NOT NULL,
    payment_method text DEFAULT 'transfer'::text NOT NULL,
    reference text,
    proof_url text,
    status text DEFAULT 'pending'::text NOT NULL,
    notes text,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.plans (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text,
    price numeric(10,2) DEFAULT 0 NOT NULL,
    currency text DEFAULT 'MZN'::text,
    visitors_limit integer,
    users_limit integer,
    departments_limit integer,
    has_whatsapp boolean DEFAULT false,
    has_email_campaigns boolean DEFAULT false,
    has_reports boolean DEFAULT false,
    has_api boolean DEFAULT false,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    company_id uuid,
    full_name text,
    avatar_url text,
    phone text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    has_completed_onboarding boolean DEFAULT false
);


--
-- Name: smtp_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.smtp_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    host text NOT NULL,
    port integer DEFAULT 587,
    username text NOT NULL,
    password text NOT NULL,
    from_email text NOT NULL,
    from_name text,
    use_tls boolean DEFAULT true,
    is_active boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: system_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.system_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key text NOT NULL,
    value jsonb DEFAULT '{}'::jsonb NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: user_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    role public.app_role DEFAULT 'user'::public.app_role NOT NULL
);


--
-- Name: visit_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.visit_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    visitor_id uuid NOT NULL,
    company_id uuid NOT NULL,
    action text NOT NULL,
    action_by uuid,
    notes text,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: visitors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.visitors (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    department_id uuid,
    manager_id uuid,
    full_name text NOT NULL,
    email text,
    phone text,
    document_type text,
    document_number text,
    company_name text,
    photo_url text,
    qr_code text,
    status public.visitor_status DEFAULT 'pending'::public.visitor_status,
    notes text,
    check_in_at timestamp with time zone,
    check_out_at timestamp with time zone,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: whatsapp_instances; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_instances (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    instance_name text NOT NULL,
    status text DEFAULT 'disconnected'::text,
    phone_number text,
    qr_code text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    evolution_api_url text,
    evolution_api_key text
);


--
-- Name: campaigns campaigns_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_pkey PRIMARY KEY (id);


--
-- Name: companies companies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.companies
    ADD CONSTRAINT companies_pkey PRIMARY KEY (id);


--
-- Name: company_plans company_plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.company_plans
    ADD CONSTRAINT company_plans_pkey PRIMARY KEY (id);


--
-- Name: departments departments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_pkey PRIMARY KEY (id);


--
-- Name: managers managers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.managers
    ADD CONSTRAINT managers_pkey PRIMARY KEY (id);


--
-- Name: message_logs message_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.message_logs
    ADD CONSTRAINT message_logs_pkey PRIMARY KEY (id);


--
-- Name: message_templates message_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.message_templates
    ADD CONSTRAINT message_templates_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: payment_requests payment_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_requests
    ADD CONSTRAINT payment_requests_pkey PRIMARY KEY (id);


--
-- Name: plans plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.plans
    ADD CONSTRAINT plans_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: smtp_settings smtp_settings_company_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.smtp_settings
    ADD CONSTRAINT smtp_settings_company_id_key UNIQUE (company_id);


--
-- Name: smtp_settings smtp_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.smtp_settings
    ADD CONSTRAINT smtp_settings_pkey PRIMARY KEY (id);


--
-- Name: system_settings system_settings_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_settings
    ADD CONSTRAINT system_settings_key_key UNIQUE (key);


--
-- Name: system_settings system_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_settings
    ADD CONSTRAINT system_settings_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_user_id_role_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role);


--
-- Name: visit_history visit_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visit_history
    ADD CONSTRAINT visit_history_pkey PRIMARY KEY (id);


--
-- Name: visitors visitors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visitors
    ADD CONSTRAINT visitors_pkey PRIMARY KEY (id);


--
-- Name: whatsapp_instances whatsapp_instances_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_instances
    ADD CONSTRAINT whatsapp_instances_pkey PRIMARY KEY (id);


--
-- Name: visitors on_visitor_status_change; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER on_visitor_status_change AFTER INSERT OR UPDATE OF status ON public.visitors FOR EACH ROW EXECUTE FUNCTION public.notify_visitor_status_change();


--
-- Name: campaigns update_campaigns_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_campaigns_updated_at BEFORE UPDATE ON public.campaigns FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


--
-- Name: companies update_companies_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_companies_updated_at BEFORE UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


--
-- Name: profiles update_profiles_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


--
-- Name: visitors update_visitors_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_visitors_updated_at BEFORE UPDATE ON public.visitors FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


--
-- Name: whatsapp_instances update_whatsapp_instances_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_whatsapp_instances_updated_at BEFORE UPDATE ON public.whatsapp_instances FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


--
-- Name: campaigns campaigns_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;


--
-- Name: campaigns campaigns_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: company_plans company_plans_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.company_plans
    ADD CONSTRAINT company_plans_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;


--
-- Name: company_plans company_plans_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.company_plans
    ADD CONSTRAINT company_plans_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.plans(id);


--
-- Name: departments departments_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;


--
-- Name: managers managers_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.managers
    ADD CONSTRAINT managers_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;


--
-- Name: managers managers_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.managers
    ADD CONSTRAINT managers_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE SET NULL;


--
-- Name: message_logs message_logs_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.message_logs
    ADD CONSTRAINT message_logs_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;


--
-- Name: message_logs message_logs_instance_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.message_logs
    ADD CONSTRAINT message_logs_instance_id_fkey FOREIGN KEY (instance_id) REFERENCES public.whatsapp_instances(id) ON DELETE SET NULL;


--
-- Name: message_logs message_logs_visitor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.message_logs
    ADD CONSTRAINT message_logs_visitor_id_fkey FOREIGN KEY (visitor_id) REFERENCES public.visitors(id) ON DELETE SET NULL;


--
-- Name: message_templates message_templates_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.message_templates
    ADD CONSTRAINT message_templates_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;


--
-- Name: notifications notifications_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;


--
-- Name: notifications notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: payment_requests payment_requests_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_requests
    ADD CONSTRAINT payment_requests_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;


--
-- Name: payment_requests payment_requests_current_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_requests
    ADD CONSTRAINT payment_requests_current_plan_id_fkey FOREIGN KEY (current_plan_id) REFERENCES public.plans(id);


--
-- Name: payment_requests payment_requests_new_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_requests
    ADD CONSTRAINT payment_requests_new_plan_id_fkey FOREIGN KEY (new_plan_id) REFERENCES public.plans(id);


--
-- Name: profiles profiles_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE SET NULL;


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: smtp_settings smtp_settings_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.smtp_settings
    ADD CONSTRAINT smtp_settings_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: visit_history visit_history_action_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visit_history
    ADD CONSTRAINT visit_history_action_by_fkey FOREIGN KEY (action_by) REFERENCES auth.users(id);


--
-- Name: visit_history visit_history_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visit_history
    ADD CONSTRAINT visit_history_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;


--
-- Name: visit_history visit_history_visitor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visit_history
    ADD CONSTRAINT visit_history_visitor_id_fkey FOREIGN KEY (visitor_id) REFERENCES public.visitors(id) ON DELETE CASCADE;


--
-- Name: visitors visitors_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visitors
    ADD CONSTRAINT visitors_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;


--
-- Name: visitors visitors_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visitors
    ADD CONSTRAINT visitors_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: visitors visitors_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visitors
    ADD CONSTRAINT visitors_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE SET NULL;


--
-- Name: visitors visitors_manager_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visitors
    ADD CONSTRAINT visitors_manager_id_fkey FOREIGN KEY (manager_id) REFERENCES public.managers(id) ON DELETE SET NULL;


--
-- Name: whatsapp_instances whatsapp_instances_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_instances
    ADD CONSTRAINT whatsapp_instances_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;


--
-- Name: companies Admins can manage companies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage companies" ON public.companies USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: user_roles Admins can manage roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage roles" ON public.user_roles USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: profiles Admins can view all profiles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all profiles" ON public.profiles FOR SELECT USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: profiles Allow insert on signup; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow insert on signup" ON public.profiles FOR INSERT WITH CHECK ((id = auth.uid()));


--
-- Name: plans Anyone can view plans; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view plans" ON public.plans FOR SELECT USING (true);


--
-- Name: payment_requests Companies can create payment requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Companies can create payment requests" ON public.payment_requests FOR INSERT WITH CHECK ((company_id = public.get_user_company_id(auth.uid())));


--
-- Name: payment_requests Companies can view own payment requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Companies can view own payment requests" ON public.payment_requests FOR SELECT USING ((company_id = public.get_user_company_id(auth.uid())));


--
-- Name: departments Managers and admins can manage departments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Managers and admins can manage departments" ON public.departments USING (((company_id = public.get_user_company_id(auth.uid())) AND (public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role))));


--
-- Name: managers Managers and admins can manage managers; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Managers and admins can manage managers" ON public.managers USING (((company_id = public.get_user_company_id(auth.uid())) AND (public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role))));


--
-- Name: smtp_settings Managers and admins can manage smtp; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Managers and admins can manage smtp" ON public.smtp_settings USING (((company_id = public.get_user_company_id(auth.uid())) AND (public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role))));


--
-- Name: visitors Managers can delete visitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Managers can delete visitors" ON public.visitors FOR DELETE USING (((company_id = public.get_user_company_id(auth.uid())) AND (public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role))));


--
-- Name: whatsapp_instances Managers can manage WhatsApp instances; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Managers can manage WhatsApp instances" ON public.whatsapp_instances USING (((company_id = public.get_user_company_id(auth.uid())) AND (public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role))));


--
-- Name: campaigns Managers can manage campaigns; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Managers can manage campaigns" ON public.campaigns USING (((company_id = public.get_user_company_id(auth.uid())) AND (public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role))));


--
-- Name: message_templates Managers can manage templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Managers can manage templates" ON public.message_templates USING (((company_id = public.get_user_company_id(auth.uid())) AND (public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role))));


--
-- Name: visit_history Public can create visit history; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public can create visit history" ON public.visit_history FOR INSERT WITH CHECK (true);


--
-- Name: visitors Public can register visitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public can register visitors" ON public.visitors FOR INSERT WITH CHECK (true);


--
-- Name: companies Public can view company for checkin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public can view company for checkin" ON public.companies FOR SELECT USING (true);


--
-- Name: departments Public can view departments for checkin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public can view departments for checkin" ON public.departments FOR SELECT USING (true);


--
-- Name: managers Public can view managers for checkin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public can view managers for checkin" ON public.managers FOR SELECT USING (true);


--
-- Name: companies Super admins can manage all companies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Super admins can manage all companies" ON public.companies USING (public.is_super_admin(auth.uid()));


--
-- Name: departments Super admins can manage all departments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Super admins can manage all departments" ON public.departments USING (public.is_super_admin(auth.uid()));


--
-- Name: managers Super admins can manage all managers; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Super admins can manage all managers" ON public.managers USING (public.is_super_admin(auth.uid()));


--
-- Name: user_roles Super admins can manage all roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Super admins can manage all roles" ON public.user_roles USING (public.is_super_admin(auth.uid()));


--
-- Name: whatsapp_instances Super admins can manage all whatsapp; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Super admins can manage all whatsapp" ON public.whatsapp_instances USING (public.is_super_admin(auth.uid()));


--
-- Name: company_plans Super admins can manage company plans; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Super admins can manage company plans" ON public.company_plans USING (public.is_super_admin(auth.uid()));


--
-- Name: payment_requests Super admins can manage payment requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Super admins can manage payment requests" ON public.payment_requests USING (public.is_super_admin(auth.uid()));


--
-- Name: plans Super admins can manage plans; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Super admins can manage plans" ON public.plans USING (public.is_super_admin(auth.uid()));


--
-- Name: system_settings Super admins can manage system settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Super admins can manage system settings" ON public.system_settings USING (public.is_super_admin(auth.uid()));


--
-- Name: message_logs Super admins can view all message logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Super admins can view all message logs" ON public.message_logs USING (public.is_super_admin(auth.uid()));


--
-- Name: profiles Super admins can view all profiles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Super admins can view all profiles" ON public.profiles USING (public.is_super_admin(auth.uid()));


--
-- Name: visitors Super admins can view all visitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Super admins can view all visitors" ON public.visitors USING (public.is_super_admin(auth.uid()));


--
-- Name: notifications System can insert notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "System can insert notifications" ON public.notifications FOR INSERT WITH CHECK (true);


--
-- Name: companies Users can create their own company; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own company" ON public.companies FOR INSERT TO authenticated WITH CHECK ((NOT (EXISTS ( SELECT 1
   FROM public.profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.company_id IS NOT NULL))))));


--
-- Name: message_logs Users can insert company message logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert company message logs" ON public.message_logs FOR INSERT WITH CHECK ((company_id = public.get_user_company_id(auth.uid())));


--
-- Name: visitors Users can update company visitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update company visitors" ON public.visitors FOR UPDATE USING ((company_id = public.get_user_company_id(auth.uid())));


--
-- Name: notifications Users can update own company notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own company notifications" ON public.notifications FOR UPDATE USING ((company_id = public.get_user_company_id(auth.uid())));


--
-- Name: profiles Users can update own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING ((id = auth.uid()));


--
-- Name: companies Users can update their own company; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own company" ON public.companies FOR UPDATE TO authenticated USING ((id = public.get_user_company_id(auth.uid()))) WITH CHECK ((id = public.get_user_company_id(auth.uid())));


--
-- Name: whatsapp_instances Users can view company WhatsApp instances; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view company WhatsApp instances" ON public.whatsapp_instances FOR SELECT USING ((company_id = public.get_user_company_id(auth.uid())));


--
-- Name: campaigns Users can view company campaigns; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view company campaigns" ON public.campaigns FOR SELECT USING ((company_id = public.get_user_company_id(auth.uid())));


--
-- Name: departments Users can view company departments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view company departments" ON public.departments FOR SELECT USING ((company_id = public.get_user_company_id(auth.uid())));


--
-- Name: managers Users can view company managers; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view company managers" ON public.managers FOR SELECT USING ((company_id = public.get_user_company_id(auth.uid())));


--
-- Name: message_logs Users can view company message logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view company message logs" ON public.message_logs FOR SELECT USING ((company_id = public.get_user_company_id(auth.uid())));


--
-- Name: notifications Users can view company notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view company notifications" ON public.notifications FOR SELECT USING ((company_id = public.get_user_company_id(auth.uid())));


--
-- Name: smtp_settings Users can view company smtp; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view company smtp" ON public.smtp_settings FOR SELECT USING ((company_id = public.get_user_company_id(auth.uid())));


--
-- Name: message_templates Users can view company templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view company templates" ON public.message_templates FOR SELECT USING (((company_id IS NULL) OR (company_id = public.get_user_company_id(auth.uid()))));


--
-- Name: visit_history Users can view company visit history; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view company visit history" ON public.visit_history FOR SELECT USING ((company_id = public.get_user_company_id(auth.uid())));


--
-- Name: visitors Users can view company visitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view company visitors" ON public.visitors FOR SELECT USING ((company_id = public.get_user_company_id(auth.uid())));


--
-- Name: profiles Users can view own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING ((id = auth.uid()));


--
-- Name: user_roles Users can view own roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own roles" ON public.user_roles FOR SELECT USING ((user_id = auth.uid()));


--
-- Name: company_plans Users can view their company plan; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their company plan" ON public.company_plans FOR SELECT USING ((company_id = public.get_user_company_id(auth.uid())));


--
-- Name: companies Users can view their own company; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own company" ON public.companies FOR SELECT USING (((id = public.get_user_company_id(auth.uid())) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: campaigns; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;

--
-- Name: companies; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

--
-- Name: company_plans; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.company_plans ENABLE ROW LEVEL SECURITY;

--
-- Name: departments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;

--
-- Name: managers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.managers ENABLE ROW LEVEL SECURITY;

--
-- Name: message_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.message_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: message_templates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.message_templates ENABLE ROW LEVEL SECURITY;

--
-- Name: notifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: payment_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.payment_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: plans; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: smtp_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.smtp_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: system_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: user_roles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

--
-- Name: visit_history; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.visit_history ENABLE ROW LEVEL SECURITY;

--
-- Name: visitors; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.visitors ENABLE ROW LEVEL SECURITY;

--
-- Name: whatsapp_instances; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.whatsapp_instances ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--




COMMIT;