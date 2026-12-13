-- 1. Create role enum and user_roles table
CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);

-- 2. Explicit grants for PostgREST (authenticated read-only, service_role full)
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

-- 3. Enable RLS on user_roles
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- 4. Policy on user_roles: users can view their own roles only
CREATE POLICY "Users can view their own roles"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 5. Security definer helper to check roles without RLS recursion
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

-- 6. Replace permissive write policy on catalog_items with admin-only write policies
DROP POLICY IF EXISTS "Anyone can manage catalog items" ON public.catalog_items;

CREATE POLICY "Admins can insert catalog items"
  ON public.catalog_items
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "Admins can update catalog items"
  ON public.catalog_items
  FOR UPDATE
  TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "Admins can delete catalog items"
  ON public.catalog_items
  FOR DELETE
  TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- 7. Restrict update_item_display_order RPC to authenticated admins only
CREATE OR REPLACE FUNCTION public.update_item_display_order(item_id uuid, new_order integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  current_order integer;
  item_category_id uuid;
  category_index integer;
  item_record RECORD;
  counter integer := 1;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden: admin role required' USING ERRCODE = '42501';
  END IF;

  -- Get current order and category of the item
  SELECT display_order, category_id INTO current_order, item_category_id
  FROM catalog_items
  WHERE id = item_id;

  -- If item not found, exit
  IF current_order IS NULL THEN
    RETURN;
  END IF;

  -- If order hasn't changed, exit
  IF current_order = new_order THEN
    RETURN;
  END IF;

  -- Shift other items in the same category
  IF new_order < current_order THEN
    UPDATE catalog_items
    SET display_order = display_order + 1
    WHERE category_id = item_category_id
      AND display_order >= new_order
      AND display_order < current_order
      AND id != item_id;
  ELSE
    UPDATE catalog_items
    SET display_order = display_order - 1
    WHERE category_id = item_category_id
      AND display_order > current_order
      AND display_order <= new_order
      AND id != item_id;
  END IF;

  -- Set the new order for the moved item
  UPDATE catalog_items
  SET display_order = new_order
  WHERE id = item_id;

  -- Now update all titles in this category based on new display_order
  WITH ordered_categories AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY created_at) as position
    FROM categories
  )
  SELECT position INTO category_index
  FROM ordered_categories 
  WHERE id = item_category_id;

  FOR item_record IN 
    SELECT id
    FROM catalog_items 
    WHERE category_id = item_category_id
    ORDER BY display_order ASC
  LOOP
    UPDATE catalog_items 
    SET title = CAST(category_index AS text) || LPAD(CAST(counter AS text), 2, '0')
    WHERE id = item_record.id
      AND title ~ '^[0-9]+$';
    
    counter := counter + 1;
  END LOOP;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.update_item_display_order(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_item_display_order(uuid, integer) TO authenticated, service_role;